# frozen_string_literal: true

require 'json'

module BreakEscape
  # The one name of each attack and each finding family (hacking screens redesign, ATTACKS.md).
  # Reads config/break_escape/attack_names.json once into frozen maps. Ids never change: a listed
  # technique id keeps its scenario's worksOn, picture and everything else, and only its `name`,
  # `summary` and `defence` come from here, so the network view, the console, the notebook, the
  # role screen and the ops log all say the same words.
  #
  # Plain Ruby, no Rails, so the validator scripts can require_relative it. Never raises: a file
  # that is missing or does not parse gives empty maps (every scenario keeps its own words).
  module AttackNames
    FILE = File.expand_path('../../config/break_escape/attack_names.json', __dir__).freeze
    PRODUCT_SLOT = '{product}'

    module_function

    # { 'techniques' => { id => { name, summary, defence, nameWithoutProduct? } }, 'families' => { id => { name, about } } }
    def data
      @data ||= load_file(FILE)
    end

    def load_file(path)
      raw = JSON.parse(File.read(path))
      {
        'techniques' => clean_map(raw['techniques'], %w[name nameWithoutProduct summary defence]),
        'families' => clean_map(raw['families'], %w[name about])
      }.freeze
    rescue StandardError
      { 'techniques' => {}.freeze, 'families' => {}.freeze }.freeze
    end

    def clean_map(map, keys)
      return {}.freeze unless map.is_a?(Hash)

      map.each_with_object({}) do |(id, entry), out|
        next unless id.is_a?(String) && !id.start_with?('_') && entry.is_a?(Hash) && text?(entry['name'])

        out[id] = keys.each_with_object({}) { |k, row| row[k] = entry[k].dup.freeze if text?(entry[k]) }.freeze
      end.freeze
    end

    def text?(value)
      value.is_a?(String) && !value.strip.empty?
    end

    # The catalog row for a technique id, or nil.
    def technique(id)
      data['techniques'][id]
    end

    # The catalog row for a family id, or nil.
    def family(id)
      data['families'][id]
    end

    # A registry entry with the catalog's words in place: a new Hash when the id is listed (name,
    # summary and defence replaced), else the entry itself. `{product}` takes the entry's
    # worksOn.product; with none the name is `nameWithoutProduct` (else the name with the slot cut).
    def apply_technique(id, entry)
      row = technique(id)
      return entry unless row && entry.is_a?(Hash)

      out = entry.dup
      out['name'] = technique_name(row, entry)
      out['summary'] = row['summary'] if row['summary']
      out['defence'] = row['defence'] if row['defence']
      out
    end

    def technique_name(row, entry)
      name = row['name']
      return name unless name.include?(PRODUCT_SLOT)

      works = entry['worksOn']
      product = works.is_a?(Hash) ? works['product'] : nil
      return name.sub(PRODUCT_SLOT) { product } if text?(product)

      row['nameWithoutProduct'] || name.sub(PRODUCT_SLOT, '').sub(/[\s:]+\z/, '')
    end

    # { familyId => name } for every family the catalog lists.
    def family_names
      data['families'].transform_values { |row| row['name'] }
    end

    # { familyId => about } for every family the catalog lists with an about-line.
    def family_abouts
      data['families'].each_with_object({}) { |(id, row), out| out[id] = row['about'] if row['about'] }
    end
  end
end
