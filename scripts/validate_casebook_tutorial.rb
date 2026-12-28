# frozen_string_literal: true

# tutorial.casebook (systems/tutorial-casebook.js) asks the player to open their laptop, look someone up
# in OSINT and find a counted clue. Each of those must be possible: the clueFacts it names (required: the
# server withholds unearned facts, so the page cannot pick one) and a laptop with the OSINT app, held from the start.
def check_casebook_tutorial(json_data)
  cfg = json_data.dig('tutorial', 'casebook')
  return [] unless cfg == true || (cfg.is_a?(Hash) && cfg['enabled'] != false)

  issues = []
  facts = json_data.dig('social', 'intelFacts')
  facts = {} unless facts.is_a?(Hash)
  named = cfg.is_a?(Hash) ? Array(cfg['clueFacts']).map { |f| f.to_s.strip }.reject(&:empty?) : []
  (named - facts.keys).each do |id|
    issues << "❌ ERROR: '#/tutorial/casebook/clueFacts': '#{id}' is not a social.intelFacts id, so finding it can never finish the clue step"
  end
  osint = lambda do |f|
    f.is_a?(Hash) && Array(f.dig('deduction', 'routes')).any? { |r| r.is_a?(Hash) && r['via'] == 'osint' }
  end
  (named & facts.keys).reject { |id| osint.call(facts[id]) }.each do |id|
    issues << "❌ ERROR: '#/tutorial/casebook/clueFacts': '#{id}' has no deduction route with via 'osint', so the OSINT lookup step cannot find it"
  end
  if named.empty?
    issues << "❌ ERROR: '#/tutorial/casebook': name the clue to find in tutorial.casebook.clueFacts (a social.intelFacts id with a deduction route via 'osint'); the page cannot see facts the player has not earned yet, so without it the laptop and clue steps never appear"
  end
  casebook = Array(json_data['startItemsInInventory']).any? do |item|
    item.is_a?(Hash) && item['type'] == 'case-file' && item.dig('minigameData', 'mode') == 'deduction'
  end
  unless casebook
    issues << "❌ ERROR: '#/tutorial/casebook': startItemsInInventory needs a case-file item with minigameData.mode 'deduction'; the tutorial asks the player to open the casebook"
  end
  laptop = Array(json_data['startItemsInInventory']).any? do |item|
    item.is_a?(Hash) && item['laptopDesktop'] == true &&
      Array(item['contents']).any? { |c| c.is_a?(Hash) && c.dig('laptopApp', 'kind') == 'osint-browser' }
  end
  unless laptop
    issues << "❌ ERROR: '#/tutorial/casebook': startItemsInInventory needs a laptopDesktop item holding an 'osint-browser' laptopApp; the tutorial asks the player to open it"
  end
  issues
end
