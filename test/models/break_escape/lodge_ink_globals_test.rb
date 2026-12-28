# frozen_string_literal: true

require 'test_helper'

# The page passes a value into a talk only if the scenario's globalVariables names it (npc-conversation-state.js
# isGlobalVariable). A chat that reads a name the server writes, but the lodge does not list, keeps its ink default for
# ever: "About something you found" never named the find, and tricks stayed on offer once asking was already open.
#
# Failure messages give the chat and the variable names only. The desk line's chat is closed to readers, so it is named
# here as not covered.
module BreakEscape
  class LodgeInkGlobalsTest < ActiveSupport::TestCase
    LODGE = Engine.root.join('scenarios/eh_lodge')
    CHATS = %w[quayle menon oduya wrona hargreaves steward barman handler].freeze
    MEMBERS = %w[quayle menon oduya wrona hargreaves].freeze

    def self.data
      @data ||= JSON.parse(ScenarioBinding.render(File.read(LODGE.join('scenario.json.erb'))))
    end

    def declared
      self.class.data['globalVariables']
    end

    # name => default, as the ink writes it
    def ink_vars(chat)
      File.read(LODGE.join("ink/ded_l_#{chat}.ink")).scan(/^\s*VAR\s+(\w+)\s*=\s*("[^"]*"|[\w.-]+)/).to_h
    end

    test 'every server-written name a lodge chat reads is in the globalVariables list' do
      server = Game.deduction_global_names_in(self.class.data)
      assert_includes server, 'pq_ded_l_quayle_wants'
      read = 0
      CHATS.each do |chat|
        names = ink_vars(chat).keys & server
        read += names.size
        assert_empty names - declared.keys, "#{chat}: server-written names missing from globalVariables"
      end
      assert_operator read, :>, 40, 'the scan found too few names to mean anything'
    end

    test 'each member lists its want, opener and story mark with the default its chat has' do
      MEMBERS.each do |m|
        assert_equal '', declared["pq_ded_l_#{m}_wants"], m
        assert_equal false, declared["tc_open_ded_l_#{m}"], m
        assert_equal false, declared["tc_mark_ded_l_#{m}"], m
        assert_equal '""', ink_vars(m)["pq_ded_l_#{m}_wants"], m
        assert_equal 'false', ink_vars(m)["tc_mark_ded_l_#{m}"], m
      end
    end
  end
end
