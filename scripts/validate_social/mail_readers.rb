# frozen_string_literal: true

require_relative '../../lib/break_escape/access_work' unless defined?(BreakEscape::AccessWork)

# phishTargets[].inRoom: the person in a room who is seen reading what the player sends
# (public/break_escape/js/systems/mail-readers.js). Silent unless a target sets inRoom.
#
#   error    inRoom names no person NPC in any room
#   error    a character target's inRoom differs from its character's channels.person
#   warning  the NPC has no needs, so they only stand still
#   warning  the reply delay is too short for a read ever to show (mail-readers.js constants)
#   warning  phone: false, and no computer of their own to read on (or readOn "phone")
#   warning  readOn on a target without inRoom
module ValidateSocial
  module MailReaders
    DEFAULT_DELAY = 20
    RUNTIME = File.expand_path('../../public/break_escape/js/systems/mail-readers.js', __dir__)

    # A read shows only if the reply is due after the app is closed, plus these three, so the
    # delay must be longer than their sum (the app cannot be closed in the instant of sending)
    def self.min_delay_seconds
      @min_delay_seconds ||= begin
        js = File.read(RUNTIME, encoding: 'utf-8')
        ms = %w[BUZZ_AFTER_CLOSE_MS LEAD_MS MIN_READ_MS].sum do |name|
          Integer(js[/^export const #{name} = (\d+);/, 1] || raise("#{name} not found in #{RUNTIME}"))
        end
        (ms % 1000).zero? ? ms / 1000 : ms / 1000.0
      end
    end

    def self.check(ctx)
      social = ctx.json['social']
      return [] unless social.is_a?(Hash)

      targets = social['phishTargets']
      targets = targets.values if targets.is_a?(Hash)
      linked, unlinked = Array(targets).grep(Hash).partition { |t| t.key?('inRoom') }
      stray = unlinked.select { |t| t.key?('readOn') }.map do |t|
        "⚠️ MAIL READERS: phishTargets '#{t['id']}': readOn does nothing without inRoom"
      end
      return stray if linked.empty?

      people = room_people(ctx.json)
      characters = social['characters'].is_a?(Hash) ? social['characters'] : {}
      stray + linked.flat_map { |t| target_issues(ctx.json, t, people, characters) }
    end

    def self.room_people(json)
      rooms = json['rooms'].is_a?(Hash) ? json['rooms'].values : []
      npcs = rooms.flat_map { |r| r.is_a?(Hash) ? Array(r['npcs']) : [] }
      npcs.select { |n| n.is_a?(Hash) && n['npcType'] == 'person' && n['accountOnly'] != true }
          .to_h { |n| [n['id'], n] }
    end

    def self.target_issues(json, target, people, characters)
      where = "MAIL READERS: phishTargets '#{target['id']}'"
      id = target['inRoom']
      npc = people[id]
      return ["❌ ERROR: #{where}: inRoom '#{id}' names no person NPC in any room"] unless npc

      issues = []
      character = characters[target['character']]
      character = {} unless character.is_a?(Hash)
      if target['character']
        person = character.dig('channels', 'person')
        if person != id
          issues << "❌ ERROR: #{where}: inRoom '#{id}' differs from character '#{target['character']}' " \
                    "channels.person (#{person.inspect})"
        end
      end
      needs = npc['needs']
      issues << "⚠️ #{where}: '#{id}' has no needs, so they only stand still while reading" unless needs.is_a?(Hash) && !needs.empty?
      delay = (target['character'] ? character['emailReplyDelay'] : target['emailReplyDelay']) || DEFAULT_DELAY
      if delay.is_a?(Numeric) && delay <= min_delay_seconds
        issues << "⚠️ #{where}: a reply delay of #{delay} s leaves no time for a read to show; " \
                  "it must be more than #{min_delay_seconds} s"
      end
      if npc['phone'] == false
        if target['readOn'] == 'phone'
          issues << "⚠️ #{where}: '#{id}' has phone: false but readOn is \"phone\", so they are never seen reading"
        elsif !own_computer?(json, npc)
          issues << "⚠️ #{where}: '#{id}' has phone: false and no computer of their own " \
                    '(needsHome naming one), so they are never seen reading'
        end
      end
      issues
    end

    def self.own_computer?(json, npc)
      home = npc['needsHome']
      return false unless home.is_a?(String)

      rooms = json['rooms'].is_a?(Hash) ? json['rooms'].values : []
      rooms.grep(Hash).flat_map { |r| Array(r['objects']) }
           .any? { |o| o.is_a?(Hash) && o['id'] == home && BreakEscape::AccessWork.desk?(json, o) }
    end
  end
end
