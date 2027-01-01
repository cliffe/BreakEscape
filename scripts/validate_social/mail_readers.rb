# frozen_string_literal: true

# phishTargets[].inRoom: the person in a room who is seen reading what the player sends
# (public/break_escape/js/systems/mail-readers.js). Silent unless a target sets inRoom.
#
#   error    inRoom names no person NPC in any room
#   error    a character target's inRoom differs from its character's channels.person
#   warning  the NPC has no needs, so they only stand still
#   warning  the reply delay is under 3 s, so no read shows
module ValidateSocial
  module MailReaders
    DEFAULT_DELAY = 20
    MIN_READ_SECONDS = 3

    def self.check(ctx)
      social = ctx.json['social']
      return [] unless social.is_a?(Hash)

      targets = social['phishTargets']
      targets = targets.values if targets.is_a?(Hash)
      linked = Array(targets).select { |t| t.is_a?(Hash) && t.key?('inRoom') }
      return [] if linked.empty?

      people = room_people(ctx.json)
      characters = social['characters'].is_a?(Hash) ? social['characters'] : {}
      linked.flat_map { |t| target_issues(t, people, characters) }
    end

    def self.room_people(json)
      rooms = json['rooms'].is_a?(Hash) ? json['rooms'].values : []
      npcs = rooms.flat_map { |r| r.is_a?(Hash) ? Array(r['npcs']) : [] }
      npcs.select { |n| n.is_a?(Hash) && n['npcType'] == 'person' && n['accountOnly'] != true }
          .to_h { |n| [n['id'], n] }
    end

    def self.target_issues(target, people, characters)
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
      if delay.is_a?(Numeric) && delay < MIN_READ_SECONDS
        issues << "⚠️ #{where}: a reply delay of #{delay} s leaves no time for a read to show"
      end
      issues
    end
  end
end
