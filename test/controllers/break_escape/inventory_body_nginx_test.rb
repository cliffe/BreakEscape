require 'test_helper'

# Round-2 pick 6: production sits behind nginx, whose client_max_body_size is its 1 MB default
# (owner, 2026-12-07). The inventory body cap is sized against that: well under 1 MB, so the game
# is the stricter layer, and above the widest legitimate body so no real request is refused.
module BreakEscape
  class InventoryBodyNginxTest < ActiveSupport::TestCase
    NGINX_DEFAULT_BODY_BYTES = 1024 * 1024
    LARGEST_TAKEABLE_ITEM_BYTES = 5_311 # sis03 coverage_decision_form, measured in INV_CAP_R1

    test 'the inventory cap is under the nginx default so the game limit is the one that answers' do
      cap = GamesController::INVENTORY_MAX_BODY_BYTES
      assert_operator cap, :<, NGINX_DEFAULT_BODY_BYTES
      assert_operator cap * 8, :<=, NGINX_DEFAULT_BODY_BYTES, 'keeps a wide margin below the proxy limit'
    end

    test 'the inventory cap stays above the widest legitimate body' do
      cap = GamesController::INVENTORY_MAX_BODY_BYTES
      assert_operator cap, :>=, Game::MAX_SAVED_CARDS_BYTES * 2
      assert_operator cap, :>=, LARGEST_TAKEABLE_ITEM_BYTES * 20
    end
  end
end
