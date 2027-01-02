module BreakEscape
  # Serving postTexts (lib/break_escape/topic_post_texts.rb): the bootstrap ships each listed osint block empty and
  # marked `dealtText`, and GET /osint_texts fills it in for the workstation the browser was opened at. Nothing without
  # topicClues.postTexts.
  module TopicPostServe
    extend ActiveSupport::Concern

    LAUNCHER_ID_MAX = 100
    # The id a laptop app opens under (laptop-apps.js asSprite): `laptop_app_<app id>`.
    LAPTOP_APP_PREFIX = 'laptop_app_'
    # One answer for every refusal: which ids are workstations, apps or unreached is never told apart.
    TOPIC_POST_REFUSED = { status: :forbidden, body: { error: 'not available' }.freeze }.freeze

    # The bootstrap step: every listed block loses its authored text (and the dealt one is never there).
    def withhold_topic_post_texts!(filtered)
      BreakEscape::TopicPostTexts.withhold!(filtered)
    end

    # GET /osint_texts?launcher=<object id>. Returns { status:, body: }. The texts of the listed blocks the browser
    # opened at `launcher` may show now: the launcher is an osint-workstation, unlocked, in a room the player has earned
    # and not shut in a closed container (or an osint app on a held laptop, below); the block is on a site it shows
    # (its minigameData.siteIds, or every site, and never a document site under the awareness profile, as the browser
    # lists them), and every showIf on the way to the block is truthy (and no hideIf holds) in the server's copy of the
    # globals, read as the browser reads it. Every refusal is the same 403 body, so an answer never tells launchers apart. Before the deal
    # the answer is { texts: {}, notDealt: true }; with no postTexts at all, an empty map.
    def topic_post_texts_for(launcher)
      return TOPIC_POST_REFUSED unless launcher.is_a?(String) && !launcher.empty? && launcher.length <= LAUNCHER_ID_MAX

      return topic_post_texts_for_laptop_app(launcher.delete_prefix(LAPTOP_APP_PREFIX)) if launcher.start_with?(LAPTOP_APP_PREFIX)

      obj = BreakEscape::DeductionRoutes.find_object(scenario_data, launcher)
      return TOPIC_POST_REFUSED unless obj.is_a?(Hash) && obj['type'] == 'osint-workstation'

      room = BreakEscape::DeductionRoutes.object_room(scenario_data, launcher)
      return TOPIC_POST_REFUSED unless room_earned?(room) && route_item_reachable?(launcher) && !route_container_closed?(obj)

      { status: :ok, body: topic_post_texts_at(obj) }
    end

    private

    # An osint-browser app on a laptop desktop (a `laptopDesktop` laptop whose contents hold an entry with a
    # `laptopApp` of kind osint-browser). Taken from the scenario itself, never the client: the player must hold an
    # unforged copy of that laptop (a start item, or one picked up later), neither the laptop nor the app may be still
    # locked, and the app's own showWhen must hold now, as the laptop desktop decides whether to show it. The answer is
    # limited to the app's siteIds and the same showIf rules as a workstation.
    def topic_post_texts_for_laptop_app(app_id)
      return TOPIC_POST_REFUSED if app_id.empty?

      found = topic_post_laptop_apps(app_id).find do |laptop, app|
        topic_post_laptop_held?(laptop) && path_unlocked?([laptop, app]) && topic_post_app_shown?(app)
      end
      return TOPIC_POST_REFUSED unless found

      { status: :ok, body: topic_post_texts_at(found.last) }
    end

    # The app's laptopApp.showWhen, as laptop-apps.js `visible` reads it, from the server's own state: { global, value? }
    # (truthy, or the same value), { item } or { itemType } held (unforged), read in the browser's order. No showWhen, or
    # one that is not an object, shows. A form the server cannot check (hasContent, which wins over the rest, arrived, an
    # array, anything else) is refused: the validator keeps postTexts sites off such apps.
    def topic_post_app_shown?(app)
      when_ = app.dig('laptopApp', 'showWhen')
      return true unless when_.is_a?(Hash) || when_.is_a?(Array) # both are `object` to the browser
      return false if when_.is_a?(Array) || when_['hasContent'] == true

      if when_['global'].is_a?(String)
        v = global_variable_value(when_['global'])
        return topic_post_truthy?(v) unless when_.key?('value')

        want = when_['value']
        # An unset global is undefined in the browser, which is not the same as null.
        return false if want.nil? && !topic_post_global_set?(when_['global'])

        return !want.is_a?(Array) && !want.is_a?(Hash) && v == want # Object.is: never two arrays or objects
      end
      return topic_post_holds?('id', when_['item']) if when_['item'].is_a?(String)
      return topic_post_holds?('type', when_['itemType']) if when_['itemType'].is_a?(String)

      false
    end

    def topic_post_global_set?(name)
      [player_state, scenario_data].any? { |d| d['globalVariables'].is_a?(Hash) && d['globalVariables'].key?(name) }
    end

    def topic_post_holds?(key, value)
      Array(player_state['inventory']).any? do |i|
        i.is_a?(Hash) && !BreakEscape::ItemIdentity.client_forged?(i) && i[key] == value
      end
    end

    # JavaScript truthiness, as the browser reads a showIf or showWhen global: nil, false, 0 and "" are false.
    def topic_post_truthy?(value)
      !(value.nil? || value == false || value == '' || (value.is_a?(Numeric) && value.zero?))
    end

    # [laptop, app] for every laptop desktop in the scenario (start items, rooms, NPC hands, at any depth) holding an
    # osint-browser app with this id (nil: every osint-browser app).
    def topic_post_laptop_apps(app_id)
      out = []
      visit = lambda do |obj|
        next unless obj.is_a?(Hash)

        contents = obj['contents']
        next unless contents.is_a?(Array)

        if obj['laptopDesktop'] == true
          contents.each do |app|
            next unless app.is_a?(Hash) && (app_id.nil? || app['id'] == app_id) && app.dig('laptopApp', 'kind') == 'osint-browser'

            out << [obj, app]
          end
        end
        contents.each { |c| visit.call(c) }
      end
      data = scenario_data.is_a?(Hash) ? scenario_data : {}
      Array(data['startItemsInInventory']).each { |i| visit.call(i) }
      (data['rooms'].is_a?(Hash) ? data['rooms'] : {}).each_value do |room|
        Array(room.is_a?(Hash) ? room['objects'] : nil).each { |o| visit.call(o) }
      end
      Array(data['npcs']).each { |npc| Array(npc.is_a?(Hash) ? npc['itemsHeld'] : nil).each { |i| visit.call(i) } }
      out
    end

    # The player's own inventory holds an unforged copy of this laptop (same id and type). Start items are seeded
    # into the inventory at game start, so they count; a laptop dropped in a room does not.
    def topic_post_laptop_held?(laptop)
      id = laptop['id']
      return false unless id.is_a?(String) && !id.empty?

      Array(player_state['inventory']).any? do |i|
        i.is_a?(Hash) && !BreakEscape::ItemIdentity.client_forged?(i) && i['id'] == id && i['type'] == laptop['type']
      end
    end

    # { texts: { block id => text } } for the launcher `obj`, or { texts: {}, notDealt: true } when there is no deal (or
    # the posts were edited after it) so the browser can say so plainly.
    def topic_post_texts_at(obj)
      return { texts: {} } if BreakEscape::TopicPostTexts.entries(scenario_data).empty?

      deal = BreakEscape::TopicClues.dealt(scenario_data)
      return { texts: {}, notDealt: true } unless deal

      ids = obj.dig('minigameData', 'siteIds')
      sites = ids.is_a?(Array) && ids.any? ? ids : nil
      rendered = begin
        BreakEscape::TopicPostTexts.render(scenario_data, deal)
      rescue BreakEscape::TopicClues::BadConfig
        return { texts: {}, notDealt: true } # the deal checked these; a game dealt before an edit gets no wrong text
      end
      texts = rendered.each_with_object({}) do |(id, r), out|
        next if sites && !sites.include?(r['site'])
        next unless BreakEscape::TopicPostTexts.site_listed?(r['site_type'], topic_post_profile)
        next unless r['show_ifs'].all? { |g| topic_post_truthy?(global_variable_value(g)) }
        next if r['hide_ifs'].any? { |names| names.all? { |g| topic_post_truthy?(global_variable_value(g)) } }

        out[id] = r['text']
      end
      { texts: texts }
    end

    def topic_post_profile
      scenario_data.is_a?(Hash) ? scenario_data.dig('social', 'osint', 'profile') : nil
    end
  end
end
