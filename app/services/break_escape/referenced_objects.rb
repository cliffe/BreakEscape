require 'set'
require_relative '../../../lib/break_escape/object_reference_tokens' unless defined?(BreakEscape::ObjectReferenceTokens)

module BreakEscape
  # Which room objects (contents included) are named somewhere else in the full scenario.
  #
  # The client keeps a scenario object with no observation, text or action live when something
  # else points at it (card 20b), and it cannot work that out itself: it never sees NPCs or other
  # rooms' objects. Game#filtered_room_data marks each object it ships whose id is in this set with `referenced: true`
  # from this set, so only objects in a room the player has opened (or a container already served)
  # carry the verdict, and no id of a still-locked room travels.
  #
  # A name counts when it appears as a token in any string or hash key anywhere else in the
  # scenario (event mappings, conditions, give_item pairs, locks, contents, NPC data), or in the
  # text of an NPC's ink story (compiled JSON, the .ink source and every file it INCLUDEs). The
  # value of an "id" key is the object's own id and is not a reference to itself. Data about how
  # characters use things (affordances, needs, homes, routines, chatter, lighting, NPC events) is
  # not read: an object named only there gives the player nothing to do (ObjectReferenceTokens).
  module ReferencedObjects
    TOKEN = /[A-Za-z0-9_-]+/.freeze
    CACHE_LIMIT = 16
    CACHE = {}
    CACHE_GUARD = Mutex.new

    module_function

    # @param scenario_data [Hash] the game's full scenario
    # @return [Set<String>] ids of room objects named elsewhere (empty when there are none)
    def ids(scenario_data)
      return Set.new unless scenario_data.is_a?(Hash)

      stories = story_paths(scenario_data)
      # Keyed by content and by the ink files' mtimes, so an edited story is read again. Hash#hash
      # is content-based and cheap beside the walk it saves; the cache holds CACHE_LIMIT entries.
      key = [scenario_data.hash, stories.map { |p| [p, story_files(p).map { |f| [f, mtime(f)] }] }]
      cached = CACHE_GUARD.synchronize { CACHE[key] }
      return cached if cached

      result = compute(scenario_data, stories)
      CACHE_GUARD.synchronize do
        CACHE.shift while CACHE.size >= CACHE_LIMIT
        CACHE[key] = result
      end
      result
    end

    def clear_cache!
      CACHE_GUARD.synchronize { CACHE.clear }
    end

    def compute(data, stories)
      object_ids = Set.new
      collect = lambda do |list|
        Array(list).each do |obj|
          next unless obj.is_a?(Hash)

          object_ids << obj['id'] if obj['id'].is_a?(String) && !obj['id'].empty?
          collect.call(obj['contents'])
        end
      end
      (data['rooms'].is_a?(Hash) ? data['rooms'].values : []).each { |r| collect.call(r['objects']) if r.is_a?(Hash) }
      return Set.new if object_ids.empty?

      tokens = ObjectReferenceTokens.player_tokens(data)
      stories.each do |path|
        text = story_text(path)
        ObjectReferenceTokens.text_tokens(text, tokens) if text
      end
      object_ids & tokens
    end

    def story_paths(data)
      found = Set.new
      scan = lambda do |v|
        case v
        when Array then v.each { |x| scan.call(x) }
        when Hash
          found << v['storyPath'] if v['storyPath'].is_a?(String)
          v.each_value { |x| scan.call(x) }
        end
      end
      scan.call(data)
      found.to_a.sort
    end

    # Compiled JSON, .ink source and the files the source includes. [] for a path outside the roots.
    def story_files(story_path)
      base = InkStoryFile.confined(story_path, InkStoryFile.allowed_roots)
      return [] unless base

      json = InkStoryFile.compiled_json(base)
      ink = InkStoryFile.ink_source(base)
      files = [json, ink].compact.map(&:to_s)
      files += InkStoryFile.includes(ink.to_s) if ink
      files
    rescue StandardError
      []
    end

    def story_text(story_path)
      texts = story_files(story_path).map { |f| InkStoryFile.read(f) }.compact
      texts.empty? ? nil : texts.join("\n")
    end

    def mtime(file)
      File.mtime(file.to_s)
    rescue SystemCallError
      nil
    end
  end
end
