# frozen_string_literal: true

# Attack fit: on Tough the attack lists show only the attacks that suit a service
# (public/break_escape/js/minigames/network-view/attack-fit.js). A finding whose right card that
# filter would leave out cannot be used there. This is the Ruby copy of the filter's kind rules;
# test/js/validate-attack-fit.test.mjs runs both over the same services and fails if they differ.
# Entry points called by scripts/validate_scenario.rb: check_attack_fit, and for attack names that
# attack_names.json has replaced, check_old_attack_names (the scenario) and check_ink_old_attack_names
# (each ink file). Fix the mission data, never the list shown in play: a list bent round one finding
# would give the answer away.
require 'json'
require_relative '../lib/break_escape/network_model'

module AttackFitRules
  KINDS = %w[web files print camera remote mail db router pairing pc unknown].freeze
  # Words in cli.service, name, label or cli.protocol, tried in this order (first hit wins)
  KIND_WORDS = [
    ['pairing', /bluetooth|\bble\b|pairing|\bnfc\b/],
    ['camera', /camera|cctv|rtsp|\bnvr\b|\bdvr\b|recorder|webcam/],
    ['print', /print|\bipp\b|jetdirect|\blpd\b/],
    ['mail', /mail|smtp|imap|\bpop3?\b|exchange/],
    ['db', /sql|database|\bdb\b|mongo|redis|oracle|postgres/],
    ['files', /\bsmb\b|cifs|share|file|\bftp\b|\bsftp\b|\bnfs\b|samba|\bnas\b|tftp/],
    ['remote', /\brdp\b|remote|\bvnc\b|\bssh\b|telnet|terminal/],
    ['router', /router|gateway|\bsnmp\b|\bdns\b|firewall|wi-?fi|access point|modem/],
    ['web', /https?|\bweb\b|portal|forum|site|\bwww\b|intranet|wiki|blog|admin page/],
    ['pc', /workstation|desktop|sign-?in|login|logon/]
  ].freeze
  KIND_PORTS = {
    'web' => [80, 443, 8000, 8008, 8080, 8443, 8888], 'files' => [20, 21, 69, 139, 445, 548, 2049],
    'print' => [515, 631, 9100], 'camera' => [554, 8554, 37_777], 'remote' => [22, 23, 3389, 5900, 5901],
    'mail' => [25, 110, 143, 465, 587, 993, 995], 'db' => [1433, 1521, 3306, 5432, 6379, 27_017],
    'router' => [53, 161, 7547]
  }.freeze
  PLAIN_TEXT = /\bhttp\b(?!s)|^http$|telnet|\bftp\b|tftp|\bpop3?\b|\bimap\b|\bsmtp\b|\bsnmp\b|\brtsp\b|\bldap\b(?!s)|\bvnc\b/
  PLAIN_PORTS = [21, 23, 69, 80, 110, 143, 161, 389, 554, 5900, 8080].freeze
  CLEARTEXT_KINDS = %w[web files print camera mail router unknown].freeze
  NEVER_ON_MACHINES = %w[fake_page urgency cover_story borrowed_authority].freeze

  module_function

  def words(service)
    cli = service['cli'].is_a?(Hash) ? service['cli'] : {}
    [cli['service'], service['name'], service['label'], cli['protocol']]
      .grep(String).reject(&:empty?).map(&:downcase)
  end

  def port_of(service)
    # A whole number, or a string of digits, as attack-fit.js reads it
    port = service['port']
    return port if port.is_a?(Integer)

    Integer(port, 10) if port.is_a?(String) && port.match?(/\A\d+\z/)
  end

  def service_kind(service, pc_host: false)
    words(service).each do |text|
      KIND_WORDS.each { |kind, re| return kind if re.match?(text) }
    end
    port = port_of(service)
    KIND_PORTS.each { |kind, ports| return kind if ports.include?(port) }
    pc_host ? 'pc' : 'unknown'
  end

  def plain_text?(service)
    words(service).any? { |t| PLAIN_TEXT.match?(t) } || PLAIN_PORTS.include?(port_of(service))
  end

  # attack-fit.js relevant(), without the `fits` list (there is none on Tough)
  def relevant?(id, card, service, pc_host: false)
    works = card.is_a?(Hash) && card['worksOn'].is_a?(Hash) ? card['worksOn'] : nil
    return true unless works
    return false if works['class'] == 'talk' || NEVER_ON_MACHINES.include?(id)
    return false if works['product'].is_a?(String) && works['product'] != service['product']
    return false if works.key?('versions') &&
                    !(works['versions'].is_a?(Array) && works['versions'].include?(service['version']))

    kind = service_kind(service, pc_host: pc_host)
    return true if kind == 'unknown'
    return false if works['class'] == 'unpatched' && [service['product'], service['version']].grep(String).all?(&:empty?)
    return true unless works['class'] == 'cleartext'

    CLEARTEXT_KINDS.include?(kind) || plain_text?(service)
  end

  # What to change in the mission so the card is listed
  def remedy(weakness_class, kind)
    case weakness_class
    when 'unpatched'
      "Set the service's `product` and `version` (as text) to what is running."
    when 'cleartext'
      "The service reads as kind '#{kind}', which sends no plain sign-ins: set its `cli.protocol` to the " \
      'plain-text protocol it uses (http, ftp, telnet, vnc), or its `cli.service` to the kind it is ' \
      '(web, files, print, camera, mail, router).'
    else
      'Give the finding to a card that can be used on a machine.'
    end
  end
end

def check_attack_fit(json_data)
  return [] unless json_data.is_a?(Hash)

  nm = BreakEscape::NetworkModel
  registry = nm.techniques(json_data)
  nm.weaknesses(json_data).filter_map do |rec|
    cards = registry.select { |_id, card| nm.technique_matches?(card, rec[:service], rec[:entry]) }
    pc = rec[:host][:kind] == 'pc'
    next if cards.empty? || cards.any? { |id, card| AttackFitRules.relevant?(id, card, rec[:service], pc_host: pc) }

    id, card = cards.first
    remedy = AttackFitRules.remedy(card['worksOn']['class'], AttackFitRules.service_kind(rec[:service], pc_host: pc))
    "⚠️ WARNING: attack fit: service '#{rec[:service_name]}' finding '#{rec[:finding_id]}': the attack that " \
      "works on it ('#{id}') is not listed for this service while the player holds one that is a usual fit. #{remedy}"
  end
end

ATTACK_NAMES_FILE = File.expand_path('../config/break_escape/attack_names.json', __dir__)

# Old card names (ATTACKS.md section 3) => technique id. These read as nothing but a card name, so
# they are found anywhere in a text.
OLD_ATTACK_NAMES = {
  'Left-behind accounts' => 'leftover_accounts', 'Read in the clear' => 'read_in_clear',
  'Fake sign-in page' => 'fake_page', 'Forum reset module' => 'forum_module',
  'Field note: old forum builds' => 'forum_module'
}.freeze
# These are ordinary English too, so only a quotation counts: in quotes, after "Technique:", or as
# the whole of a `name`.
OLD_ATTACK_NAMES_IF_QUOTED = {
  'Default logins' => 'default_logins', 'Missing updates' => 'missing_updates',
  'Shared accounts' => 'shared_accounts', 'Urgency' => 'urgency', 'Cover story' => 'cover_story',
  'Borrowed authority' => 'borrowed_authority'
}.freeze

# Current names that begin with an old one ("Urgency pressure"): taken out of a text before the old names are sought
NEW_NAMES_OVER_OLD = JSON.parse(File.read(ATTACK_NAMES_FILE, encoding: 'UTF-8'))['techniques'].values
                         .flat_map { |e| [e['name'], e['nameWithoutProduct']].compact }
                         .select { |n| OLD_ATTACK_NAMES_IF_QUOTED.keys.any? { |old| n.start_with?("#{old} ") } }.freeze

def old_attack_names_in(text, whole_name: false)
  text = NEW_NAMES_OVER_OLD.reduce(text) { |t, name| t.gsub(name, '') }
  found = OLD_ATTACK_NAMES.select { |old, _| text.include?(old) }
  quoted = OLD_ATTACK_NAMES_IF_QUOTED.select do |old, _|
    name = Regexp.escape(old)
    (whole_name && text == old) || text.match?(/Technique: #{name}\b|["“‘]#{name}["”’]|(?<!\w)'#{name}'(?!\w)/)
  end
  found.merge(quoted)
end

def old_attack_name_warning(where, old, id)
  entry = JSON.parse(File.read(ATTACK_NAMES_FILE, encoding: 'UTF-8'))['techniques'].fetch(id)
  "⚠️ WARNING: old attack name: #{where} says '#{old}'; that attack is now called " \
    "'#{entry['nameWithoutProduct'] || entry['name']}'. Use the new name."
end

def check_old_attack_names(json_data)
  issues = []
  walk = lambda do |node, path, key|
    case node
    when Array then node.each_with_index { |child, i| walk.call(child, "#{path}[#{i}]", key) }
    when Hash
      node.each do |k, child|
        # Family names are findings, named as states: the catalog names those
        next if k.to_s.start_with?('_') || (path.empty? && k.to_s == 'techniqueFamilies')

        # A bare ordinary word is an old name only where the field is a card's own name
        card_name = k.to_s == 'name' && (path.match?(/\Atechniques\.[^.]+\z/) || node['type'] == 'technique_card')
        walk.call(child, path.empty? ? k.to_s : "#{path}.#{k}", card_name ? 'card_name' : k.to_s)
      end
    when String
      old_attack_names_in(node, whole_name: key == 'card_name').each do |old, id|
        issues << old_attack_name_warning("scenario.json.erb '#{path}'", old, id)
      end
    end
  end
  walk.call(json_data, '', nil)
  issues
end

def check_ink_old_attack_names(ink_lines, source_ink_path)
  ink_lines.each_with_index.flat_map do |line, i|
    old_attack_names_in(line.sub(%r{(?<!:)//.*}, '')).map do |old, id|
      old_attack_name_warning("'#{source_ink_path}' line #{i + 1}", old, id)
    end
  end
end
