# frozen_string_literal: true

require 'ipaddr'
require 'json'

module BreakEscape
  # Player-supplied VM addresses (standalone mode's vm_ips_json on POST /games).
  #
  # The map reaches the scenario ERB render through vm_context['vm_ips'], and some templates
  # print an address inside a JSON string. Only a VM name made of safe characters and a plain
  # IPv4 or IPv6 address survive; anything else is dropped and logged, so a crafted value can
  # never carry a quote into the rendered scenario. Templates escape the value as well.
  #
  # Plain Ruby (ipaddr, json): the validator and tools load lib/ outside Rails.
  module VmIps
    NAME_PATTERN = /\A[a-z0-9_-]{1,64}\z/i
    # IPAddr also accepts a prefix ("10.0.0.0/8") and, for IPv6, a zone id; neither is an address
    # a player types for a VM, so only these characters get as far as IPAddr.
    ADDRESS_CHARS = /\A[0-9a-f.:]{2,45}\z/i
    MAX_ENTRIES = 32

    module_function

    # Parse the raw vm_ips_json text. Returns a clean Hash (possibly empty) or nil when the text is
    # not a JSON object at all.
    def parse(raw, logger: nil)
      parsed = JSON.parse(raw.to_s)
      return nil unless parsed.is_a?(Hash)

      sanitise(parsed, logger: logger)
    rescue JSON::ParserError => e
      logger&.warn("[BreakEscape] Invalid vm_ips_json: #{e.message}")
      nil
    end

    # Keep only safe name => valid address pairs. Accepts anything; returns a Hash.
    def sanitise(map, logger: nil)
      return {} unless map.is_a?(Hash)

      clean = {}
      map.each do |name, address|
        if clean.size >= MAX_ENTRIES
          logger&.warn('[BreakEscape] vm_ips: too many entries, the rest dropped')
          break
        end

        key = name.to_s
        value = valid_address(address)
        if key.match?(NAME_PATTERN) && value
          clean[key] = value
        else
          logger&.warn("[BreakEscape] vm_ips: dropped entry #{key[0, 64].inspect}")
        end
      end
      clean
    end

    # The address as typed (trimmed), or nil when it is not a plain IPv4/IPv6 address.
    def valid_address(address)
      return nil unless address.is_a?(String)

      text = address.strip
      return nil unless text.match?(ADDRESS_CHARS)

      ip = IPAddr.new(text)
      return nil unless ip.ipv4? || ip.ipv6?
      # IPAddr.new('10.0.0') pads to 10.0.0.0 on some Rubies; insist on the typed form for IPv4.
      return nil if ip.ipv4? && ip.to_s != text

      text
    rescue IPAddr::Error, ArgumentError
      nil
    end
  end
end
