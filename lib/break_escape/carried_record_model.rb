# frozen_string_literal: true

module BreakEscape
  # EH1 9A: the global names a scenario's carriedRecord block yields (CarriedRecord). Plain Ruby, no
  # Rails, so the validator and scripts/server_owned_globals.rb agree with the server.
  module CarriedRecordModel
    module_function

    # Every name the block asks for: <prefix>_t_<technique>, <prefix>_k_<technique>,
    # <prefix>_u_<upgrade>, <prefix>_role (role: true). [] without a block or prefix.
    def all_names(block)
      return [] unless block.is_a?(Hash)

      prefix = block['prefix']
      return [] unless prefix.is_a?(String) && !prefix.empty?

      names = Array(block['techniques']).grep(String).flat_map { |t| ["#{prefix}_t_#{t}", "#{prefix}_k_#{t}"] }
      names += block['upgrades'].keys.map { |u| "#{prefix}_u_#{u}" } if block['upgrades'].is_a?(Hash)
      names << "#{prefix}_role" if block['role'] == true
      names.uniq
    end

    # The names the server writes: those declared in globalVariables.
    def global_names(block, declared)
      return [] unless declared.is_a?(Hash)

      all_names(block).select { |n| declared.key?(n) }
    end
  end
end
