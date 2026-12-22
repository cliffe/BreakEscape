module BreakEscape
  # Play companion, slice 1: the owner's feedback panel (lib/break_escape/companion.rb).
  # Routes exist only in development with BREAK_ESCAPE_COMPANION=1. Every request passes
  # companion_gate! first, ahead of the CSRF check (review G4), so anyone but the owner on
  # their own game gets an empty 404, never a 422 that shows the route is there.
  class CompanionController < ApplicationController
    # The page's own type for the feedback body. Rails has no parser for it, so the text, context
    # and picture never reach request.params or the "Parameters:" log line (review L-a, G-a):
    # they are read from raw_post here, after the gate and its size check.
    BODY_TYPE = 'application/x-be-companion'.freeze
    BODY_NESTING_MAX = 32

    prepend_before_action :companion_gate!

    # POST companion/feedback: { kind, text, context, picture }.
    def feedback
      body = checked_body
      return unless body

      kind = body['kind'].presence
      return render_error('bad_kind', :unprocessable_entity) unless kind.nil? || Companion::KINDS.include?(kind)

      text = body['text']
      return render_error('bad_text', :unprocessable_entity) unless text.nil? || text.is_a?(String)

      text = text.to_s.strip
      return render_error('text_too_long', :unprocessable_entity) if text.length > Companion::TEXT_MAX
      return render_error('empty', :unprocessable_entity) if text.empty? && kind.nil?

      ctx = body['context']
      return unless context_ok?(ctx)

      picture = nil
      if body['picture'].present?
        return render_error('picture_too_large', :payload_too_large) if body['picture'].to_s.bytesize > Companion::PICTURE_MAX * 4 / 3 + 64

        picture = Companion.decode_picture(body['picture'])
        return render_error('bad_picture', :unprocessable_entity) unless picture
        return render_error('picture_too_large', :payload_too_large) if picture[0].bytesize > Companion::PICTURE_MAX
      end

      driven = driven_by(body)
      return unless driven
      return render_error('rate', :too_many_requests) unless Companion.rate_ok?(@game.id)

      masker = Companion::Masker.for_game(@game)
      saved = Companion.save_item(@game, kind: kind, text: masker.mask(text), ctx: masker.mask(ctx), picture: picture, **driven)
      render json: { ok: true, n: saved[:n], seq: saved[:seq] }, status: :created
    rescue Companion::Full
      render_error('folder_full', :insufficient_storage)
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # POST companion/say: { text, context }. A question for the guide: masked and capped as
    # feedback is, saved as an item (via "say") and sent to the inbox as a "say" line. Saved
    # whether or not a guide is listening; the reply says which, so the page can tell the owner,
    # and carries the masked text as saved, which is all the page keeps of the question.
    def say
      body = checked_body
      return unless body

      text = body['text']
      return render_error('bad_text', :unprocessable_entity) unless text.is_a?(String)

      text = text.strip
      return render_error('text_too_long', :unprocessable_entity) if text.length > Companion::TEXT_MAX
      return render_error('empty', :unprocessable_entity) if text.empty?

      ctx = body['context']
      return unless context_ok?(ctx)

      driven = driven_by(body)
      return unless driven
      return render_error('rate', :too_many_requests) unless Companion.rate_ok?(@game.id, bucket: :say, limit: Companion::SAY_PER_MINUTE)

      masker = Companion::Masker.for_game(@game)
      masked = masker.mask(text)
      saved = Companion.save_item(@game, kind: nil, text: masked, ctx: masker.mask(ctx), picture: nil, via: 'say', **driven)
      render json: { ok: true, n: saved[:n], seq: saved[:seq], listening: Companion.listening?(@game), text: masked },
             status: :created
    rescue Companion::Full
      render_error('folder_full', :insufficient_storage)
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # POST companion/beat: { event, <id fields> } (Companion::BEATS). A story beat for the guide:
    # ids only, checked and masked, then one inbox line. Nothing is written while the owner has
    # the guide's questions off (204). Small bodies only.
    def beat
      return render_error('too_large', :payload_too_large) if request.content_length.to_i > Companion::BEAT_BODY_MAX

      body = checked_body
      return unless body

      line = Companion.clean_beat(body)
      return render_error('bad_beat', :unprocessable_entity) unless line
      return render_error('rate', :too_many_requests) unless Companion.rate_ok?(@game.id, bucket: :beat, limit: Companion::BEAT_PER_MINUTE)

      # Id values only: a game secret that matches a key or event name must not reshape the line
      masker = Companion::Masker.for_game(@game)
      line = line.to_h { |key, value| [key, key == 'event' ? value : masker.mask(value)] }
      seq = Companion.save_beat(@game, line)
      return head(:no_content) unless seq

      render json: { ok: true, seq: seq }, status: :created
    rescue Companion::Full
      render_error('folder_full', :insufficient_storage)
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # POST companion/setting: { proactive: "on" | "quiet" | "off" }. The owner's choice for the
    # guide's own questions, saved in settings.json and sent to the inbox so the guide knows.
    def setting
      return render_error('too_large', :payload_too_large) if request.content_length.to_i > Companion::BEAT_BODY_MAX

      body = checked_body
      return unless body

      value = body['proactive']
      return render_error('bad_setting', :unprocessable_entity) unless body.keys == ['proactive'] && Companion::PROACTIVE.include?(value)
      return render_error('rate', :too_many_requests) unless Companion.rate_ok?(@game.id, bucket: :setting, limit: Companion::SETTING_PER_MINUTE)

      seq = Companion.save_proactive(@game, value)
      render json: { ok: true, seq: seq, proactive: value }, status: :created
    rescue Companion::Full
      render_error('folder_full', :insufficient_storage)
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # POST companion/control: { action, ... } (slice 4, S1_CONTRACT.md "POST companion/control").
    # hand_over gives the guide control, take_back returns it to the owner from any tab and is
    # never refused for its body, hand_back is the driving tab returning it. 200 on success.
    def control
      return render_error('too_large', :payload_too_large) if request.content_length.to_i > Companion::CONTROL_BODY_MAX

      body = checked_body
      return unless body

      req = Companion.clean_control(body)
      return render_error('bad_control', :unprocessable_entity) unless req

      if req['action'] == 'hand_over' && !Companion.rate_ok?(@game.id, bucket: :hand_over, limit: Companion::HAND_OVER_PER_MINUTE)
        return render_error('rate', :too_many_requests)
      end

      req['step'] = req['step'].merge('reason' => Companion::Masker.for_game(@game).mask(req['step']['reason'])) if req['step']
      Rails.logger.info("[companion] take_back epoch=#{req['epoch'].inspect} why=#{req['why']}") if req['action'] == 'take_back'
      result, state = Companion.control!(@game, req)
      if result == :stale
        render json: { ok: false, error: 'stale', epoch: state['epoch'] }, status: :conflict
      else
        render json: { ok: true, holder: state['holder'], epoch: state['epoch'], handover: state['handover'] }
      end
    rescue Companion::Full
      render_error('folder_full', :insufficient_storage)
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # GET companion/status?tab=. listening: a guide touched guide.alive in the last 35 s;
    # guide_age: whole seconds since then (null with no heartbeat file). last_seq is the inbox's,
    # outbox_seq the guide outbox's (where a freshly loaded page starts reading). proactive is the
    # owner's setting for the guide's questions (slice 3). holder, epoch, handover and goal come
    # from control.json after any lapse; tab (the driving tab only) refreshes the holder's seen.
    def status
      age = Companion.guide_age(@game)
      tab = request.query_parameters['tab']
      control = Companion.control_state(@game, tab: Companion.tab_ok?(tab) ? tab : nil)
      guide = control['holder'] == 'guide'
      render json: { listening: !age.nil? && age <= Companion::HEARTBEAT_MAX_AGE, epoch: control['epoch'],
                     holder: control['holder'], handover: guide ? control['handover'] : nil, goal: guide ? control['goal'] : nil,
                     last_seq: Companion.last_seq(@game), guide_age: age, outbox_seq: Companion.outbox_seq(@game),
                     proactive: Companion.proactive(@game) }
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # GET companion/outbox?after=N: the guide's lines with a seq above N (kinds say, ask,
    # sections, handback, and cmd only for the current hand-over while the guide holds control),
    # oldest first, at most 50, masked like feedback.
    # 204 when there is nothing new. Both answers carry X-Be-Guide-Age (seconds since the
    # heartbeat, or "none"), so the page's poll also keeps the status wording fresh,
    # X-Be-Outbox-Seq (the outbox's highest seq, 0 with no file), so the page sees it start again,
    # and X-Be-Holder and X-Be-Epoch from control.json (after any lapse).
    def outbox
      raw = request.query_parameters.fetch('after', '0')
      return render_error('bad_after', :bad_request) unless raw.is_a?(String) && raw.match?(/\A(0|[1-9]\d{0,17})\z/)

      response.headers['Cache-Control'] = 'no-store'
      age = Companion.guide_age(@game)
      response.headers['X-Be-Guide-Age'] = age.nil? ? 'none' : age.to_s
      control = Companion.control_state(@game)
      response.headers['X-Be-Holder'] = control['holder']
      response.headers['X-Be-Epoch'] = control['epoch'].to_s
      lines, last = Companion.outbox_lines(@game, after: raw.to_i, control: control)
      response.headers['X-Be-Outbox-Seq'] = last.to_s
      return head(:no_content) if lines.empty?

      masker = Companion::Masker.for_game(@game)
      render json: { lines: masker.mask(lines), last_seq: last }
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # GET companion/claim?token=: standalone only. Sets the owner cookie when the token
    # matches tmp/handover/companion/owner.token, then goes to the game page.
    def claim
      return head(:not_found) unless Companion.claim_valid?(request.query_parameters['token'])

      cookies.signed[Companion::COOKIE] = {
        value: Companion.token_digest(Companion.owner_token),
        httponly: true, same_site: :strict, path: '/'
      }
      redirect_to game_page_path_for(@game)
    end

    private

    def companion_gate!
      return head(:not_found) unless Companion.allowed?(current_player, request, cookies, claim: action_name == 'claim')

      raw = request.path_parameters[:id].to_s
      return head(:not_found) unless raw.match?(/\A[1-9]\d{0,17}\z/)

      @game = Game.find_by(id: raw.to_i, player: current_player)
      return head(:not_found) unless @game
      return unless request.post?

      length = request.headers['CONTENT_LENGTH']
      return head(:length_required) unless length.to_s.match?(/\A\d+\z/)

      render_error('too_large', :payload_too_large) if length.to_i > Companion::BODY_MAX
    rescue StandardError => e
      # The class only: a message can quote a parameter, the cookie or the token
      Rails.logger.warn("[companion] gate error: #{e.class.name}") if Companion.dev_env?
      head :not_found
    end

    # The parsed body of a POST, or nil after rendering the error.
    def checked_body
      unless request.media_type == BODY_TYPE
        render_error('bad_content_type', :unsupported_media_type)
        return nil
      end
      body = read_body
      render_error('bad_json', :bad_request) unless body
      body
    end

    # { driver:, step: } for save_item from a feedback or say body (slice 4): driver "guide" or
    # absent, step an op name from rules.json or absent. nil after rendering the error.
    def driven_by(body)
      driver = body['driver']
      step = body['step']
      rules = Companion.rules
      error = 'bad_driver' unless driver.nil? || driver == 'guide'
      error ||= 'bad_step' unless step.nil? || (step.is_a?(String) && rules && rules['ops'].key?(step))
      render_error(error, :unprocessable_entity) if error
      error ? nil : { driver: driver || 'owner', step: step }
    end

    # Whether the context is absent or an object under the cap; renders the error when not.
    def context_ok?(ctx)
      error = ['bad_context', :unprocessable_entity] unless ctx.nil? || ctx.is_a?(Hash)
      error ||= ['context_too_large', :payload_too_large] if ctx && JSON.generate(ctx).bytesize > Companion::CONTEXT_MAX
      render_error(*error) if error
      error.nil?
    end

    def render_error(code, status)
      render json: { ok: false, error: code }, status: status
    end

    # The body as a Hash, or nil when it is not one JSON object in UTF-8.
    def read_body
      raw = request.raw_post.to_s.dup.force_encoding(Encoding::UTF_8)
      return nil unless raw.valid_encoding?

      parsed = JSON.parse(without_lone_surrogates(raw), max_nesting: BODY_NESTING_MAX)
      parsed.is_a?(Hash) ? parsed : nil
    rescue JSON::ParserError, JSON::NestingError
      nil
    end

    # An escaped backslash, a surrogate pair, or a surrogate on its own.
    SURROGATE_ESCAPES = /\\\\|\\u[dD][89abAB]\h{2}\\u[dD][c-fC-F]\h{2}|\\u[dD][89a-fA-F]\h{2}/.freeze

    # JSON.stringify writes a lone surrogate (text the page cut inside an emoji) as an escape, which
    # the parser refuses or turns into invalid UTF-8. It becomes '?'.
    def without_lone_surrogates(raw)
      raw.gsub(SURROGATE_ESCAPES) { |m| m.length == 6 ? '?' : m }
    end
  end
end
