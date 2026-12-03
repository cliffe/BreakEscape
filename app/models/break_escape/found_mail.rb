module BreakEscape
  # Found-account mail (SE mail client, social.mailClient): a mailbox whose every account is
  # kind "found" (each with an `unlockedBy` global) is earned, not given. A kind "created" account
  # (freemail) also has an `unlockedBy`, but the player makes it at once, so its mail is never
  # withheld. A gated mailbox's seeded messages stay out of the bootstrap until the server's own
  # copy of that global is true, then GET /found_mail serves them. A deduction claim by mail
  # (via: mail) is refused when every message that grants the fact sits in a mailbox the player
  # has not reached. Reads existing state only: nothing here is written to player_state or synced.
  module FoundMail
    extend ActiveSupport::Concern

    # { mailbox id => [unlockedBy globals] } for each gated mailbox. Only kind "found" accounts gate;
    # a mailbox that any other account (given, created) or an account without an `unlockedBy` also
    # reads is not gated.
    def found_mail_gates
      mail = mail_client_config
      return {} unless mail

      by_box = Hash.new { |h, k| h[k] = [] }
      Array(mail['accounts']).each do |acct|
        next unless acct.is_a?(Hash) && acct['id'].is_a?(String)

        box = (acct['mailbox'].is_a?(String) && !acct['mailbox'].empty? ? acct['mailbox'] : acct['id'])
        gate = acct['kind'] == 'found' && acct['unlockedBy'].is_a?(String) && !acct['unlockedBy'].empty? ? acct['unlockedBy'] : nil
        by_box[box] << gate
      end
      by_box.reject { |_, gates| gates.include?(nil) }.transform_values(&:uniq)
    end

    # True when the mailbox is not gated, or one of its gate globals is true in the server's state.
    # Pass `gates` (found_mail_gates) when asking about several mailboxes, so it is computed once.
    def found_mailbox_reached?(box_id, gates = found_mail_gates)
      gates = gates[box_id.to_s]
      gates.nil? || gates.any? { |name| global_variable_value(name) == true }
    end

    # Cuts the seeded messages of unreached gated mailboxes out of a bootstrap copy (edited in place).
    def withhold_found_mail!(filtered)
      mail = filtered.dig('social', 'mailClient')
      return unless mail.is_a?(Hash) && mail['seededMessages'].is_a?(Array)

      gates = found_mail_gates
      gated = gates.keys.reject { |box| found_mailbox_reached?(box, gates) }
      return if gated.empty?

      mail['seededMessages'] = mail['seededMessages'].reject { |m| m.is_a?(Hash) && gated.include?(m['mailbox']) }
    end

    # The seeded messages of gated mailboxes the player has reached (the bootstrap holds no copy).
    # GET /found_mail answers with this. The copy is cleaned as the bootstrap's is: author notes
    # ("_" keys) are stripped here, and the controller runs filter_requires_recursive over it.
    # A timed seed (deliverAt) starts its countdown when the client first loads it, after the gate opens.
    def found_mail_for_client
      mail = mail_client_config
      return [] unless mail

      gates = found_mail_gates
      reached = gates.keys.select { |box| found_mailbox_reached?(box, gates) }
      msgs = Array(mail['seededMessages']).select { |m| m.is_a?(Hash) && reached.include?(m['mailbox']) }.map(&:deep_dup)
      BreakEscape::AuthorNotes.strip_notes!(msgs, nil)
      msgs
    end

    # A mail claim for `fact`: false when messages grant it and all of them sit in an unreached gated
    # mailbox. A fact no authored message grants (mail delivered by ink) is not judged here.
    def found_mail_claim_ok?(fact)
      seeds = Array(mail_client_config&.dig('seededMessages')).select do |m|
        m.is_a?(Hash) && Array(m['highlights']).any? { |h| h.is_a?(Hash) && h['grants'] == fact }
      end
      return true if seeds.empty?

      gates = found_mail_gates
      seeds.any? { |m| found_mailbox_reached?(m['mailbox'], gates) }
    end

    private

    def mail_client_config
      mail = scenario_data.is_a?(Hash) ? scenario_data.dig('social', 'mailClient') : nil
      mail.is_a?(Hash) ? mail : nil
    end
  end
end
