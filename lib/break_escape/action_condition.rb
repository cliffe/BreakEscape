# frozen_string_literal: true

module BreakEscape
  # The strict action-condition evaluator (deduction plan §5.8): the Ruby twin of
  # evaluateActionCondition and parseActionCondition in
  # public/break_escape/js/utils/global-condition.js. The server needs it for the `condition` on
  # actions it runs itself and on `debrief.notes`. A shared conformance file,
  # test/js/fixtures/action_condition/conformance.json, keeps the two in step.
  #
  # Grammar: every term is exactly one of
  #   globalVars.name            !globalVars.name  (any number of !, spaces allowed)
  #   globalVars.name OP literal    OP: === !== >= <= > <
  #                                 literal: true, false, null, a number, 'text' or "text"
  # joined by && and ||, with no parentheses. Anything else is malformed, and a malformed condition
  # is false. Whitespace is the ASCII set only, as on the JS side.
  #
  # Values follow JavaScript: a name missing from the globals is `undefined` (not equal to null),
  # truthiness is JavaScript's, and >, <, >=, <= compare as JavaScript does (two strings by code
  # unit, anything else as numbers, NaN never). Plain Ruby, no ActiveSupport.
  module ActionCondition
    WS = "[ \\t\\n\\r\\f\\v]"
    NAME = /\A(?:!#{WS}*)*globalVars\.(\w+)\z/.freeze
    COMPARE = /\AglobalVars\.(\w+)#{WS}*(===|!==|>=|<=|>|<)#{WS}*(true|false|null|-?\d+(?:\.\d+)?|'[^'"]*'|"[^'"]*")\z/.freeze
    TRIM = /\A#{WS}+|#{WS}+\z/.freeze
    UNDEFINED = Object.new.freeze

    module_function

    def ascii_trim(text)
      text.gsub(TRIM, '')
    end

    # A Proc of the globals (a String-keyed Hash) answering true or false, or nil when the condition
    # is not in the grammar.
    def parse(condition)
      return nil unless condition.is_a?(String) && !ascii_trim(condition).empty?

      alternatives = condition.split('||', -1).map do |alt|
        terms = alt.split('&&', -1).map { |t| parse_term(t) }
        return nil if terms.empty? || terms.any?(&:nil?)

        terms
      end
      ->(globals) { alternatives.any? { |terms| terms.all? { |t| t.call(globals) } } }
    end

    def well_formed?(condition)
      !parse(condition).nil?
    end

    # True only for a well-formed condition that holds. Anything malformed is false.
    def evaluate(condition, globals = {})
      holds = parse(condition)
      return false unless holds

      holds.call(globals.is_a?(Hash) ? globals : {}) == true
    end

    # The global names a condition reads.
    def globals_in(condition)
      return [] unless condition.is_a?(String)

      condition.scan(/globalVars\.(\w+)/).flatten.uniq
    end

    def parse_term(term)
      t = ascii_trim(term)
      if (name = t.match(NAME))
        negations = t.count('!')
        key = name[1]
        return ->(g) { truthy?(value_of(g, key)) ^ negations.odd? }
      end
      cmp = t.match(COMPARE)
      return nil unless cmp

      key = cmp[1]
      op = cmp[2]
      rhs = literal(cmp[3])
      ->(g) { compare(value_of(g, key), op, rhs) }
    end

    def value_of(globals, key)
      globals.key?(key) ? globals[key] : UNDEFINED
    end

    def literal(token)
      case token
      when 'true' then true
      when 'false' then false
      when 'null' then nil
      when /\A-?\d+(?:\.\d+)?\z/ then token.include?('.') ? Float(token) : Integer(token, 10)
      else
        # Mirrors the shared utils/parse-literal.js, unescape included: /^['"](.*)['"]$/, where `.`
        # stops at a line break (so a quoted text holding one stays as the raw token, quotes and
        # all), then \' \" \\ unescaped inside the quotes
        m = token.match(/\A['"](.*)['"]\z/)
        m ? m[1].gsub(/\\(['"\\])/, '\1') : token
      end
    end

    def compare(value, op, rhs)
      case op
      when '===' then strict_equal?(value, rhs)
      when '!==' then !strict_equal?(value, rhs)
      else relational(value, op, rhs)
      end
    end

    # JavaScript ===: same type and value; numbers by value (1 === 1.0); undefined is not null
    def strict_equal?(value, rhs)
      return false if value.equal?(UNDEFINED)
      return value == rhs if value.is_a?(Numeric) && rhs.is_a?(Numeric)
      return value == rhs if value.nil? || value == true || value == false || value.is_a?(String)

      false
    end

    def truthy?(value)
      return false if value.equal?(UNDEFINED) || value.nil? || value == false
      return false if value.is_a?(Numeric) && (value.zero? || (value.is_a?(Float) && value.nan?))
      return false if value == ''

      true
    end

    # JavaScript's abstract relational comparison for >, <, >=, <=
    def relational(value, op, rhs)
      a = to_primitive(value)
      b = to_primitive(rhs)
      if a.is_a?(String) && b.is_a?(String)
        x = a.encode('UTF-16LE').unpack('v*')
        y = b.encode('UTF-16LE').unpack('v*')
      else
        x = to_number(a)
        y = to_number(b)
        return false if x.nan? || y.nan?
      end
      apply(x, op, y)
    end

    def apply(left, op, right)
      cmp = left <=> right
      case op
      when '>' then cmp.positive?
      when '<' then cmp.negative?
      when '>=' then cmp >= 0
      else cmp <= 0
      end
    end

    def to_primitive(value)
      case value
      when Array then value.map { |v| v.nil? ? '' : to_primitive(v).to_s }.join(',')
      when Hash then '[object Object]'
      else value
      end
    end

    def to_number(value)
      return Float::NAN if value.equal?(UNDEFINED)
      return 0.0 if value.nil? || value == false
      return 1.0 if value == true
      return value.to_f if value.is_a?(Numeric)

      string_to_number(value.to_s)
    end

    def string_to_number(text)
      s = text.gsub(/\A[\s ﻿  ]+|[\s ﻿  ]+\z/, '')
      return 0.0 if s.empty?
      return Float::INFINITY if s.match?(/\A\+?Infinity\z/)
      return -Float::INFINITY if s == '-Infinity'
      return Integer(s, 16).to_f if s.match?(/\A0[xX]\h+\z/)
      return Float::NAN unless s.match?(/\A[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\z/)

      Float(s)
    end
  end
end
