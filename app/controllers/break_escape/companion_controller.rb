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
      return render_error('bad_content_type', :unsupported_media_type) unless request.media_type == BODY_TYPE

      body = read_body
      return render_error('bad_json', :bad_request) unless body

      kind = body['kind'].presence
      return render_error('bad_kind', :unprocessable_entity) unless kind.nil? || Companion::KINDS.include?(kind)

      text = body['text']
      return render_error('bad_text', :unprocessable_entity) unless text.nil? || text.is_a?(String)

      text = text.to_s.strip
      return render_error('text_too_long', :unprocessable_entity) if text.length > Companion::TEXT_MAX
      return render_error('empty', :unprocessable_entity) if text.empty? && kind.nil?

      ctx = body['context']
      return render_error('bad_context', :unprocessable_entity) unless ctx.nil? || ctx.is_a?(Hash)

      return render_error('context_too_large', :payload_too_large) if ctx && JSON.generate(ctx).bytesize > Companion::CONTEXT_MAX

      picture = nil
      if body['picture'].present?
        return render_error('picture_too_large', :payload_too_large) if body['picture'].to_s.bytesize > Companion::PICTURE_MAX * 4 / 3 + 64

        picture = Companion.decode_picture(body['picture'])
        return render_error('bad_picture', :unprocessable_entity) unless picture
        return render_error('picture_too_large', :payload_too_large) if picture[0].bytesize > Companion::PICTURE_MAX
      end

      return render_error('rate', :too_many_requests) unless Companion.rate_ok?(@game.id)

      masker = Companion::Masker.for_game(@game)
      saved = Companion.save_item(@game, kind: kind, text: masker.mask(text), ctx: masker.mask(ctx), picture: picture)
      render json: { ok: true, n: saved[:n], seq: saved[:seq] }, status: :created
    rescue Companion::Full
      render_error('folder_full', :insufficient_storage)
    rescue Companion::Refused
      render_error('folder_refused', :conflict)
    end

    # GET companion/status. listening: a guide touched guide.alive in the last 35 s.
    # Slice 4 adds the control epoch.
    def status
      render json: { listening: Companion.listening?(@game), epoch: 0, last_seq: Companion.last_seq(@game) }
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
    rescue StandardError
      head :not_found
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
