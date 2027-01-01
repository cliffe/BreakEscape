# frozen_string_literal: true

require 'test_helper'

# EH1 lodge: the till's admin screen is a password lock on Kwame's account, checked by the server.
#
# No dealt value is printed or put in a failure message: assert with booleans and fixed messages.
module BreakEscape
  class LodgeTillScreenTest < ActiveSupport::TestCase
    PATH = Engine.root.join('scenarios/eh_lodge/scenario.json.erb')

    def new_game
      game = Game.new(mission: break_escape_missions(:ceo_exfil), player: break_escape_demo_users(:test_user),
                      scenario_data: JSON.parse(ScenarioBinding.render(File.read(PATH)).to_s))
      game.save!
      game
    end

    def bar(game)
      game.scenario_data.dig('rooms', 'lodge_bar')
    end

    def object(game, id)
      bar(game)['objects'].find { |o| o['id'] == id }
    end

    def account_password(game)
      bar(game)['npcs'].find { |n| n['id'] == 'ded_l_barman' }.dig('creds', 'password')
    end

    def opens?(game, attempt, method = 'password')
      !!game.validate_unlock('object', 'lodge_till_screen', attempt, method)
    end

    test 'the screen is a password lock on the same account as the bar PC' do
      game = new_game
      screen = object(game, 'lodge_till_screen')
      assert screen['locked'] == true && screen['lockType'] == 'password', 'the screen is not a password lock'
      assert account_password(game).present?, 'no account password'
      assert screen['requires'] == account_password(game), 'the screen asks for something else'
    end

    test 'a wrong password, the drawer PIN or picks are refused and the account password opens it' do
      game = new_game
      drawer = object(game, 'lodge_till')['requires'].to_s
      refute opens?(game, 'not-the-password'), 'a wrong password opened it'
      refute opens?(game, drawer), 'the drawer PIN opened it as a password'
      refute opens?(game, drawer, 'pin'), 'the drawer PIN opened it'
      refute opens?(game, '', 'lockpick'), 'picks opened it'
      assert opens?(game, account_password(game)), 'the account password was refused'
    end
  end
end
