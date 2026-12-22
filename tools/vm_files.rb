#!/usr/bin/env ruby
# frozen_string_literal: true

# Masked view and editor for the files a SAFETYNET SecGen scenario plants on its VMs.
#
#   tools/vm_files.rb list FILE.xml [--system NAME] [--kind KIND] [--grep RE]
#   tools/vm_files.rb show FILE.xml ID [--grep RE] [--body]
#   tools/vm_files.rb set FILE.xml ID[:PART] --from PATH|-
#   tools/vm_files.rb set-path FILE.xml ID NEWNAME
#
# KIND is leak, pre_leak, history, account, web or msg.
# Flags, passwords and keys are always masked. There is no unmask option, --grep
# matches masked text only, and XML is never quoted in errors.
# Edits are limited to m02, m03, m06, m08, m09 and m10 under
# scenarios/break_escape/safetynet/. Secret values and datastore values cannot
# be edited. set and set-path report only the id, value number and word counts.
# Text you write that matches a secret is masked when read back, so reading back
# an edited value can confirm a guess. Do not use it that way.
#
# Exit codes: 0 ok, 1 no match, 2 misuse, 3 refused, 4 not on the edit
# allowlist (or read-only), 5 edit check failed (file restored).
require 'optparse'
require 'json'
require 'set'
require 'cgi'
require 'erb'
require 'rexml/document'

module VmFiles
  class Refused < StandardError
    attr_reader :status

    def initialize(message, status = 3)
      super(message)
      @status = status
    end
  end

  SECRET_RE = /pass|pwd|key|secret|token|flag|pin|code|hash|salt|shift|answer|cred|private|cert|seed/i
  TEXT_INPUTS = /\A(?:strings_to_leak|strings_to_pre_leak|strings_to_leak_in_history|welcome_msg|server_name|
                  hostname|domain|username|organisation|heading|paragraphs|main_page_paragraph_content|
                  history_.*commit_message|commit_author_.*|repo_name|autologin_user|pre_leak_filename|
                  .*leaked_filename.*)\z/x
  # Encoder pass-through: classified like whatever it feeds.
  PASSTHROUGH = 'strings_to_encode'
  # String input => the filename input that pairs with it.
  PAIRS = {
    'strings_to_leak' => %w[leaked_filenames leaked_filename],
    'strings_to_pre_leak' => %w[pre_leaked_filenames pre_leak_filename],
    'strings_to_leak_in_history' => %w[history_leaked_filenames]
  }.freeze
  FILENAME_INPUTS = PAIRS.values.flatten.freeze
  KNOWN_INTOS = (PAIRS.keys + FILENAME_INPUTS + %w[accounts welcome_msg server_name organisation]).freeze
  KINDS = %w[leak pre_leak history account web msg].freeze
  EDITABLE_PATH = %r{/scenarios/break_escape/safetynet/m(?:02|03|06|08|09|10)_[^/]+\.xml\z}

  # Where each module writes its leaks: [leak dir, pre-leak dir]. From the
  # module manifests. %u is the module's user, %s its storage_directory.
  BASE_DIRS = {
    'proftpd_133c_backdoor' => ['/root', '/home/ftp'],
    'distcc_exec' => ['/home/distccd', nil],
    'ssh_erlangotp_rce' => ['/home/%u', nil],
    'bludit_upload_images_exec' => ['/var/www/bludit-3-9-2/bl-content/tmp', '/var/www/bludit-3-9-2'],
    'sudo_root_less' => ['/root', '/root'],
    'sudo_root_more' => ['/root', '/root'],
    'sudo_root_awk' => ['/root', nil],
    'sudo_root_apt_get' => ['/root', nil],
    'apache_druid_rce' => ['/home/%u', nil],
    'maltrail_rce' => ['/home/%u', nil],
    'nostromo_code_exec' => ['/home/nostromousr', nil],
    'nfs_overshare' => ['%s', nil],
    'nc_backdoor_docker_esc' => ['/root', nil],
    'nc_backdoor_chroot_esc' => ['/root', nil],
    'gitlist_040' => ['/home/git', '/home/git/repositories/%r'],
    'zip_file' => ['%s', nil],
    'parameterised_website' => ['/var/www/parameterised_website', nil]
  }.freeze
  MESSAGE_MODULES = { 'after_login_message' => '(login message)', 'nc_message' => '(netcat message)' }.freeze

  # One raw <value> element: the editable byte span and its decoded text.
  RawValue = Struct.new(:start, :stop, :cdata, :text, :full, :editable)

  # Finds the byte span of every <value> text node without re-serialising.
  module Lexer
    TOKEN = /(?<comment><!--.*?-->)|(?<cdata><!\[CDATA\[.*?\]\]>)|(?<pi><\?.*?\?>)|(?<decl><![A-Za-z])|
             (?<tag><[^<>"']*(?:(?:"[^"]*"|'[^']*')[^<>"']*)*>)|(?<text>[^<]+)/mx
    ENTITY = /&(?:amp|lt|gt|quot|apos|#\d+|#x\h+);|\r\n|\r|./m
    NAMED = { 'amp' => '&', 'lt' => '<', 'gt' => '>', 'quot' => '"', 'apos' => "'" }.freeze

    module_function

    # Decoded characters of a raw text run, each with its [start, stop) offset.
    def decode(raw, cdata: false)
      chars = +''
      offsets = []
      pos = 0
      raw.scan(cdata ? /\r\n|\r|./m : ENTITY) do |tok|
        chars << decode_token(tok)
        offsets << [pos, pos + tok.length]
        pos += tok.length
      end
      [chars, offsets]
    end

    def decode_token(tok)
      return "\n" if tok.start_with?("\r")
      return tok if tok.length == 1

      name = tok[1..-2]
      return NAMED[name] if NAMED.key?(name)

      (name.start_with?('#x') ? name[2..].to_i(16) : name[1..].to_i).chr(Encoding::UTF_8)
    end

    # Offsets are character offsets into src.
    def values(src)
      out = []
      current = nil
      pos = 0
      while pos < src.length
        m = TOKEN.match(src, pos)
        raise Refused, 'cannot read this file' unless m && m.begin(0) == pos && !m[:decl]

        pos = m.end(0)
        if m[:tag] && m[:tag].match?(%r{\A<value(?:\s[^>]*)?/>\z})
          out << RawValue.new(m.begin(0), m.begin(0), false, '', '', false)
        elsif m[:tag] && m[:tag].match?(/\A<value(?:\s|>)/)
          raise Refused, 'cannot read this file' if current

          current = []
        elsif m[:tag] && m[:tag].match?(%r{\A</value\s*>\z}) && current
          out << build(current, m.begin(0))
          current = nil
        elsif current
          current << m
        end
      end
      out
    end

    def build(tokens, close_at)
      full = tokens.filter_map do |m|
        if m[:text] then decode(m[:text]).first
        elsif m[:cdata] then decode(m[:cdata][9..-4], cdata: true).first
        end
      end.join
      blank = ->(m) { m[:text] && m[:text].strip.empty? }
      cdata = tokens.select { |m| m[:cdata] }
      if cdata.size == 1 && tokens.all? { |m| m[:cdata] || blank.call(m) }
        m = cdata.first
        RawValue.new(m.begin(0) + 9, m.end(0) - 3, true, decode(m[:cdata][9..-4], cdata: true).first, full, true)
      elsif tokens.size == 1 && tokens.first[:text]
        RawValue.new(tokens.first.begin(0), tokens.first.end(0), false, full, full, true)
      else
        RawValue.new(close_at, close_at, false, full, full, false)
      end
    end
  end

  # Finds spans to hide in one string. Knows the file's literal secrets.
  class Masker
    PRIORITY = %w[KEY SECRET FLAG SECRET? T N B].freeze
    PATTERNS = [
      ['KEY', /-----BEGIN [^-\n]*-----.*?(?:-----END [^-\n]*-----|\z)/m],
      ['KEY', /\$(?:1|5|6|y|2[aby])\$[^\s"':]+/],
      ['FLAG', /\w+\{[^}]*\}/],
      # "password was X", "the password for gary is X", "pw: X", "login a / X".
      # A slash only counts with space round it, so paths are left alone.
      ['SECRET?', %r{\b(?:pass(?:word|code|phrase|wd)?s?|pwd?|pin(?:[ -]code)?|code|key|log-?in|cred(?:ential)?s?)\b
                     (?:[ \t]+[\w'.@-]+){0,3}?
                     (?:\s+(?:is|was|are)\b\s*:?|\s*[:=]|\s+/(?=\s))
                     \s*\K[^\s\[]\S*(?:\s+/\s+[^\s\[]\S*)?}xi],
      ['SECRET?', /\b(?:passwd|pw)[ \t]+\K[^\s\[]\S*/i],
      ['SECRET?', /\b(?:pin(?:[ -]code)?|code)[ \t]*\#?[ \t]*\K\d{3}\b/i],
      ['T', /\b\d{1,2}:\d{2}\b/],
      ['N', /\d{4,}/],
      ['B', /\b\h{16,}\b/]
    ].freeze
    B64 = %r{[A-Za-z0-9+/=]{16,}}
    # In a path, a slash separates names, so it ends a base64 run.
    PATH_B64 = /[A-Za-z0-9+=]{16,}/

    def initialize
      @raw = Set.new
      @stripped = Set.new
    end

    def add_secret(value)
      s = value.to_s.strip
      return if s.empty?

      items = [s, *s.lines.map(&:strip)]
      items.concat(s.split(/[,\n]/).map(&:strip)) if s.include?(',')
      items.uniq.reject(&:empty?).each { |item| add_one(item) }
    end

    def spans(text, path: false)
      found = PATTERNS.flat_map { |label, re| matches(text, re).map { |a, b| [a, b, label] } }
      matches(text, path ? PATH_B64 : B64).each do |a, b|
        run = text[a...b]
        found << [a, b, 'B'] if run.match?(/\d|[+=]/) || (run.match?(/[A-Z]/) && run.match?(/[a-z]/))
      end
      found.concat(secret_spans(text))
      merge(found)
    end

    def mask(text, numbered: false, path: false)
      render(text, spans(text, path: path), numbered: numbered)
    end

    private

    def secret_spans(text)
      found = []
      lower = text.each_char.map { |c| c.downcase[0] }.join
      @raw.each { |needle| each_index(lower, needle) { |i| found << [i, i + needle.length, 'SECRET'] } }
      norm = +''
      map = []
      lower.each_char.with_index do |c, i|
        next unless c.match?(/[[:alnum:]]/)

        norm << c
        map << i
      end
      @stripped.each do |needle|
        each_index(norm, needle) { |i| found << [map[i], map[i + needle.length - 1] + 1, 'SECRET'] }
      end
      found
    end

    def render(text, spans, numbered: false)
      out = +''
      pos = 0
      spans.each_with_index do |(a, b, label), i|
        out << text[pos...a] << (numbered ? "[M#{i + 1}]" : "[#{label}]")
        pos = b
      end
      out << text[pos..].to_s
    end

    def matches(text, regex)
      text.to_enum(:scan, regex).map { Regexp.last_match.offset(0) }
    end

    def each_index(haystack, needle)
      at = 0
      while (i = haystack.index(needle, at))
        yield i
        at = i + 1
      end
    end

    def merge(found)
      found.sort_by { |a, b, _| [a, -b] }.each_with_object([]) do |(a, b, label), out|
        if out.any? && a < out.last[1]
          last = out.last
          last[1] = [last[1], b].max
          last[2] = label if PRIORITY.index(label) < PRIORITY.index(last[2])
        else
          out << [a, b, label]
        end
      end
    end

    def add_one(secret)
      return if secret.length < 3

      variants(secret).each do |v|
        down = v.downcase
        @raw << down if down.length >= 3
        bare = down.gsub(/[^[:alnum:]]/, '')
        @stripped << bare if bare.length >= 3
      end
    end

    def variants(secret)
      both = [secret, secret.reverse]
      shifted = both.flat_map { |s| (1..25).map { |n| caesar(s, n) } }
      hex = secret.unpack1('H*')
      encoded = [hex, hex.scan(/../).map { |h| "x#{h}" }.join, CGI.escape(secret), ERB::Util.url_encode(secret)]
      both + shifted + encoded + base64_variants(secret)
    end

    def caesar(str, shift)
      str.gsub(/[A-Za-z]/) do |c|
        base = c.ord < 97 ? 65 : 97
        ((c.ord - base + shift) % 26 + base).chr
      end
    end

    # The base64 characters fixed by the secret at each of the three alignments.
    def base64_variants(secret)
      bytes = secret.b
      (0..2).filter_map do |offset|
        enc = [("\0".b * offset) + bytes].pack('m0')
        from = [0, 2, 3][offset]
        to = (offset + bytes.length) * 8 / 6
        piece = enc[from...to].to_s
        piece if piece.length >= 4
      end
    end
  end

  # A classification: :text, :json, :secret or :hidden, with the input name.
  Ctx = Struct.new(:type, :name)

  Part = Struct.new(:type, :label, :ctx, :raw, :stored)
  Item = Struct.new(:id, :system, :owner, :into, :index, :node, :parts, :module_name, :kind, :chain,
                    :comments, :path, :pair, :paired)

  # A parsed scenario file.
  class Scenario
    attr_reader :items, :masker, :src, :values, :path

    def initialize(path)
      @path = path
      @src = File.binread(path).force_encoding('UTF-8')
      raise Refused, 'cannot read this file' unless @src.valid_encoding?

      parse
      @masker = Masker.new
      @short_owners = Set.new
      analyse_datastores
      build_items
      collect_secrets
      finish_items
    end

    def short_secret?(item)
      @short_owners.include?([item.system, item.owner])
    end

    def newline
      @src.include?("\r\n") ? "\r\n" : "\n"
    end

    private

    def parse
      @doc = REXML::Document.new(@src)
      raise Refused, 'cannot read this file' unless @doc.root

      @values = Lexer.values(@src)
      elements = []
      walk_elements(@doc.root) { |e| elements << e if e.name == 'value' }
      norm = ->(s) { s.gsub(/\r\n?/, "\n") }
      same = elements.size == @values.size && elements.zip(@values).all? do |e, raw|
        norm.call(e.texts.map(&:value).join) == norm.call(raw.full)
      end
      raise Refused, 'cannot read this file' unless same

      @raw_of = {}.compare_by_identity
      elements.zip(@values).each { |e, raw| @raw_of[e] = raw }
    end

    def walk_elements(element, &block)
      yield element
      element.elements.each { |child| walk_elements(child, &block) }
    end

    def children(element, name = nil)
      element.elements.to_a.select { |c| name.nil? || c.name == name }
    end

    def systems
      children(@doc.root, 'system')
    end

    def classify(into, parent)
      return parent if parent&.type == :secret
      return parent || Ctx.new(:hidden, into) if into == PASSTHROUGH
      return Ctx.new(:secret, into) if into.match?(SECRET_RE)
      return parent if parent&.type == :hidden
      return Ctx.new(:text, into) if into.match?(TEXT_INPUTS)
      return Ctx.new(:json, into) if into == 'accounts'

      Ctx.new(:hidden, into)
    end

    # Yields every node below element with the classification that applies to it.
    # forced is the secret classification inherited by generator inputs.
    def visit(element, ctx, &block)
      element.elements.each do |node|
        case node.name
        when 'value', 'datastore' then yield node, ctx
        when 'generator', 'encoder'
          yield node, ctx
          parent = node.name == 'encoder' || ctx&.type == :secret ? ctx : nil
          children(node, 'input').each do |input|
            visit(input, classify(input.attributes['into'].to_s, parent), &block)
          end
        end
      end
    end

    def analyse_datastores
      @writers = Hash.new { |h, k| h[k] = [] }
      @consumers = []
      systems.each do |system|
        children(system).each do |child|
          if child.name == 'input' && child.attributes['into_datastore']
            @writers[child.attributes['into_datastore']] << child
          else
            children(child, 'input').each do |input|
              ctx = classify(input.attributes['into'].to_s, nil)
              visit(input, ctx) { |n, c| @consumers << [n.text.to_s.strip, c, nil] if n.name == 'datastore' }
            end
          end
        end
      end
      @writers.each do |name, inputs|
        inputs.each do |input|
          visit(input, nil) { |n, c| @consumers << [n.text.to_s.strip, c, name] if n.name == 'datastore' }
        end
      end
      fixed_point
    end

    def fixed_point
      @sink = Set.new(@writers.keys.grep(SECRET_RE))
      @tainted = @sink.dup
      loop do
        before = [@sink.size, @tainted.size]
        @consumers.each do |ref, ctx, writer|
          @sink << ref if ctx&.type == :secret || (writer && @sink.include?(writer))
          @tainted << writer if writer && @tainted.include?(ref)
        end
        @writers.each do |name, inputs|
          dirty = inputs.any? do |input|
            found = false
            visit(input, nil) { |n, c| found = true if n.name == 'generator' || c&.type == :secret }
            found
          end
          @tainted << name if dirty
        end
        @tainted.merge(@sink)
        break if before == [@sink.size, @tainted.size]
      end
    end

    def datastore_ctx(name, seen = Set.new)
      return Ctx.new(:secret, name) if @tainted.include?(name)
      return Ctx.new(:hidden, name) if seen.include?(name)

      types = @consumers.select { |ref, _, _| ref == name }.map do |_, ctx, writer|
        ctx ? ctx.type : datastore_ctx(writer, seen | [name]).type
      end.uniq
      return Ctx.new(types.first, name) if types == [:text] || types == [:json]

      Ctx.new(:hidden, name)
    end

    def build_items
      @items = []
      @owner_counts = Hash.new(0)
      systems.each do |system|
        sys = children(system, 'system_name').first&.text.to_s.strip
        children(system).each do |child|
          if child.name == 'input' && (store = child.attributes['into_datastore'])
            datastore_items(sys, child, store)
          elsif children(child, 'input').any?
            module_items(sys, child)
          end
          account_items(sys, child)
        end
      end
    end

    def datastore_items(sys, input, store)
      ctx = datastore_ctx(store)
      children(input).each do |node|
        next if node.name == 'generator' && node.attributes['type'] == 'account'

        index = @items.count { |i| i.system == sys && i.owner == 'datastore' && i.into == store }
        add_item(sys, 'datastore', store, index, input, node, ctx, nil)
      end
    end

    def module_name(element)
      mp = element.attributes['module_path']
      return element.name unless mp

      mp.split('/').last.to_s.gsub(/[\^$]/, '')
    end

    def module_items(sys, element)
      name = module_name(element)
      count = (@owner_counts[[sys, name]] += 1)
      owner = count > 1 ? "#{name}##{count}" : name
      grouped_items(sys, owner, element, name, nil)
    end

    def account_items(sys, element)
      walk_elements(element) do |node|
        next unless node.name == 'generator' && node.attributes['type'] == 'account'

        user = children(node, 'input').find { |i| i.attributes['into'] == 'username' }
        user = user && children(user, 'value').first&.text.to_s.strip
        count = (@owner_counts[[sys, :account]] += 1)
        owner = user.to_s.empty? ? "acct:##{count}" : "acct:#{user}"
        owner = "#{owner}##{count}" if @items.any? { |i| i.system == sys && i.owner == owner }
        forced = element.attributes['into_datastore'].to_s
        parent = @sink.include?(forced) ? Ctx.new(:secret, forced) : nil
        grouped_items(sys, owner, node, 'account', parent)
      end
    end

    # One item per child of the owner's inputs, bare values first.
    def grouped_items(sys, owner, element, name, parent)
      children(element, 'input').group_by { |i| i.attributes['into'].to_s }.each do |into, inputs|
        nodes = inputs.flat_map { |input| children(input).map { |n| [n, input] } }
        values, others = nodes.partition { |n, _| n.name == 'value' }
        ctx = classify(into, parent)
        (values + others).each_with_index do |(node, input), index|
          add_item(sys, owner, into, index, input, node, ctx, name)
        end
      end
    end

    def add_item(sys, owner, into, index, input, node, ctx, name)
      parts = []
      chain = []
      collect_parts(node, ctx, parts, chain)
      parts.each { |p| p.stored = true } if owner == 'datastore'
      @items << Item.new(nil, sys, owner, into, index, node, parts, name, nil, chain.join(' > '),
                         comments_for(input), nil, nil, false)
    end

    def collect_parts(node, ctx, parts, chain)
      case node.name
      when 'value'
        parts << Part.new(:value, nil, ctx, @raw_of[node])
      when 'datastore'
        parts << Part.new(:datastore, datastore_label(node, ctx), ctx, nil)
      when 'generator', 'encoder'
        if node.name == 'encoder'
          chain << encoder_label(node)
        else
          parts << Part.new(:generator, generator_label(node), ctx, nil)
        end
        return if node.attributes['type'] == 'account'

        parent = node.name == 'encoder' || ctx.type == :secret ? ctx : nil
        children(node, 'input').each do |input|
          sub = classify(input.attributes['into'].to_s, parent)
          children(input).each { |child| collect_parts(child, sub, parts, chain) }
        end
      end
    end

    def encoder_label(node)
      label = node.attributes['module_path']&.split('/')&.last || node.attributes['type'].to_s
      label.gsub(/[\^$()]/, '')
    end

    def generator_label(node)
      mp = node.attributes['module_path']
      return "[RANDOM:#{mask_plain(mp.split('/').last.to_s.gsub(/[\^$]/, ''))}]" if mp&.include?('random')

      type = node.attributes['type'] || mp.to_s.split('/').last
      type == 'flag_generator' ? '[FLAG]' : "[GEN:#{type}]"
    end

    # Generator types are module names, not scenario text.
    def mask_plain(text)
      text.to_s.gsub(/\d{4,}/, '[N]')
    end

    def datastore_label(node, ctx)
      name = node.text.to_s.strip
      return "[SECRET:#{ctx.name}]" if ctx.type == :text && @tainted.include?(name)

      access = node.attributes['access']
      "[DS:#{name}#{"[#{access.gsub(/[^\w\-]/, '?')}]" if access}]"
    end

    def comments_for(input)
      found = []
      walk_elements(input) { |e| found.concat(e.comments) }
      node = input.previous_sibling
      while node && !node.is_a?(REXML::Element)
        found << node if node.is_a?(REXML::Comment)
        node = node.previous_sibling
      end
      found.map { |c| "<!-- [comment, #{c.string.split.size} words] -->" }
    end

    def collect_secrets
      systems.each do |system|
        children(system).each do |child|
          if child.name == 'input' && (store = child.attributes['into_datastore'])
            ctx = datastore_ctx(store)
            forced = @sink.include?(store) ? ctx : nil
            children(child).each { |node| note_datastore_node(node, ctx, forced) }
          else
            children(child, 'input').each do |input|
              visit(input, classify(input.attributes['into'].to_s, nil)) { |n, c| note_secret(n, c) }
            end
          end
        end
      end
    end

    # A generator's own inputs are judged by name, so an account's documents do
    # not become secrets just because the account datastore is tainted.
    def note_datastore_node(node, ctx, forced)
      return note_secret(node, ctx) if node.name == 'value'
      return unless %w[generator encoder].include?(node.name)

      parent = node.name == 'encoder' ? ctx : forced
      children(node, 'input').each do |input|
        sub = classify(input.attributes['into'].to_s, parent)
        children(input).each { |child| note_datastore_node(child, sub, forced) }
      end
    end

    def note_secret(node, ctx)
      return unless node.name == 'value'

      text = node.texts.map(&:value).join
      @masker.add_secret(text) if ctx&.type == :secret
      return unless text.strip.start_with?('{', '[')

      begin
        json_secrets(JSON.parse(text), ctx&.type == :secret)
      rescue JSON::ParserError, JSON::NestingError
        nil
      end
    end

    def json_secrets(obj, secret)
      case obj
      when Hash then obj.each { |k, v| json_secrets(v, secret || k.to_s.match?(SECRET_RE)) }
      when Array then obj.each { |v| json_secrets(v, secret) }
      when String, Numeric then @masker.add_secret(obj.to_s) if secret
      end
    end

    def finish_items
      @items.each do |item|
        item.parts.each do |part|
          next unless part.type == :value && part.ctx.type == :secret

          len = part.raw.full.strip.length
          @short_owners << [item.system, item.owner] if len.positive? && len < 3
        end
      end
      @items.each do |item|
        item.id = "#{safe(item.system)}/#{safe(item.owner)}/#{safe_into(item.into)}[#{item.index}]"
        item.kind = kind_of(item)
      end
      disambiguate_ids
      pair_items
    end

    def safe(text)
      @masker.mask(text.to_s).gsub(%r{[\s/]}, '_')
    end

    def safe_into(into)
      KNOWN_INTOS.include?(into) ? into : safe(into)
    end

    def disambiguate_ids
      @items.group_by(&:id).each_value do |group|
        group.drop(1).each_with_index { |item, n| item.id = "#{item.id}~#{n + 2}" }
      end
    end

    def kind_of(item)
      return 'msg' if MESSAGE_MODULES.key?(item.module_name) || item.into == 'welcome_msg'
      return 'history' if item.into.start_with?('history_') || item.into == 'strings_to_leak_in_history'
      return 'pre_leak' if item.into.include?('pre_leak')
      return 'account' if item.owner.start_with?('acct:') || item.into == 'accounts'
      return 'web' if item.module_name == 'parameterised_website' || item.into == 'organisation'

      'leak'
    end

    def pair_items
      @items.group_by { |i| [i.system, i.owner] }.each_value do |group|
        PAIRS.each do |strings_into, name_intos|
          strings = group.select { |i| i.into == strings_into }
          names = group.select { |i| name_intos.include?(i.into) }
          next if strings.empty?

          pair_group(strings, names, name_intos.first)
        end
        group.each { |i| i.path ||= full_path(i, rendered_name(i)) if FILENAME_INPUTS.include?(i.into) }
        group.each { |i| i.path ||= MESSAGE_MODULES[i.module_name] || '-' }
      end
    end

    def pair_group(strings, names, name_into)
      unclear = ambiguous?(strings) || ambiguous?(names)
      defaults = names.empty? ? default_names(strings.first, name_into) : []
      strings.each_with_index do |item, n|
        next item.path = MESSAGE_MODULES[item.module_name] if MESSAGE_MODULES.key?(item.module_name)
        next item.path = 'cannot tell (pairing)' if unclear

        pair = names[n]
        name = pair ? rendered_name(pair) : defaults[n]
        item.pair = pair
        pair.paired = true if pair
        item.path = name ? full_path(item, name) : 'cannot tell (pairing)'
      end
    end

    def ambiguous?(items)
      return false if items.empty?

      kinds = items.map { |i| i.node.name == 'value' }.uniq
      return true if kinds.size > 1 || items.any? { |i| i.node.name == 'datastore' }

      items.any? do |i|
        i.node.name == 'encoder' && !encoder_label(i.node).match?(/concatenate|selector/) &&
          children(i.node, 'input').select { |input| input.attributes['into'] == PASSTHROUGH }
                                  .sum { |input| children(input).size } > 1
      end
    end

    # Masked in one go: a secret may contain a slash or run across parts.
    def full_path(item, name)
      @masker.mask("#{directory(item)}/#{name}", path: true)
    end

    # Unmasked: only full_path may print it.
    def rendered_name(item)
      item.parts.map { |p| p.type == :value ? value_text(p).strip : p.label }.join
    end

    def value_text(part)
      case part.ctx.type
      when :secret then "[SECRET:#{part.ctx.name}]"
      when :hidden then "[HIDDEN: unclassified input #{part.ctx.name}]"
      else part.raw.full
      end
    end

    def directory(item)
      return "/home/#{item.owner.delete_prefix('acct:').gsub(%r{[\s/]}, '_')}" if item.owner.start_with?('acct:')

      pre = item.into.include?('pre_leak') || item.into.include?('history')
      template = BASE_DIRS[item.module_name]&.[](pre ? 1 : 0)
      return '(base dir unknown)' unless template

      template.gsub('%u') { module_input(item, 'unix_username') || '<user>' }
              .gsub('%s') { module_input(item, 'storage_directory') || '<storage_directory>' }
              .gsub('%r') { module_input(item, 'repo_name') || '<repo>' }
    end

    # A literal value the module was given, else its metadata default. Unmasked.
    def module_input(item, into)
      own = @items.find { |i| i.system == item.system && i.owner == item.owner && i.into == into }
      if own
        part = own.parts.first
        return part.label unless part.type == :value

        # Shown in paths only; not editable as a value.
        return (part.ctx.type == :secret ? value_text(part) : part.raw.full).strip
      end

      text = defaults_for(item.module_name, into).find { |d| d[0] == 'value' && !d[1].empty? }
      text && text[1]
    end

    def default_names(item, into)
      defaults_for(item.module_name, into).map do |name, text|
        name == 'value' ? (text unless text.empty?) : '(generated name)'
      end
    end

    # [[element name, text]] of the module's default_input, read from metadata.
    def defaults_for(name, into)
      meta = metadata(name)
      return [] unless meta

      found = []
      meta.root.elements.each do |e|
        next unless e.name == 'default_input' && e.attributes['into'] == into

        e.elements.each { |c| found << [c.name, c.text.to_s.strip] }
      end
      found
    end

    def metadata(name)
      @metadata ||= {}
      return @metadata[name] if @metadata.key?(name)

      file = module_files(name)
      @metadata[name] = file.size == 1 ? REXML::Document.new(File.read(file.first, encoding: 'UTF-8')) : nil
    rescue REXML::ParseException, SystemCallError, ArgumentError
      @metadata[name] = nil
    end

    def tree_root
      dir = File.dirname(File.realpath(@path))
      dir = File.dirname(dir) until File.directory?(File.join(dir, 'modules')) || dir == File.dirname(dir)
      File.directory?(File.join(dir, 'modules')) ? dir : nil
    end

    # secgen_metadata.xml files whose module folder is called name. Windows and
    # example modules only count when nothing else matches.
    def module_files(name)
      root = tree_root
      return [] unless root && name != 'account'

      @all_metadata ||= Dir.glob('modules/**/secgen_metadata.xml', base: root)
      found = @all_metadata.select { |f| File.basename(File.dirname(f)) == name }
      preferred = found.grep_v(%r{/windows/|/code_examples/})
      (preferred.empty? ? found : preferred).map { |f| File.join(root, f) }
    end
  end

  # Turns items into masked text.
  class View
    def initialize(scenario)
      @scenario = scenario
      @masker = scenario.masker
    end

    def editable?(part)
      return false unless part.type == :value && !part.stored && part.ctx.type == :text && part.raw.editable

      !part.raw.text.strip.start_with?('{', '[')
    end

    # The masked form of a part; numbered gives round-trip placeholders.
    def part_text(part, numbered: false)
      return part.label unless part.type == :value

      text = part.raw.editable ? part.raw.text : part.raw.full
      stripped = text.strip
      return "[SECRET:#{part.ctx.name}]" if part.ctx.type == :secret
      if part.ctx.type == :hidden
        return stripped if stripped.match?(/\A(?:(?:\d{1,3}\.){3}\d{1,3}|true|false)\z/i)

        return "[HIDDEN: unclassified input #{part.ctx.name}]"
      end
      return json_text(stripped) if stripped.start_with?('{', '[')
      return "[HIDDEN: unclassified input #{part.ctx.name}]" if part.ctx.type == :json

      @masker.mask(text, numbered: numbered)
    end

    def json_text(text)
      JSON.pretty_generate(redact(JSON.parse(text)))
    rescue JSON::ParserError, JSON::NestingError, JSON::GeneratorError
      '[HIDDEN: unparsed JSON]'
    end

    def redact(obj)
      case obj
      when Hash
        obj.to_h do |k, v|
          [@masker.mask(k), k.match?(SECRET_RE) ? "[SECRET:#{@masker.mask(k)}]" : redact(v)]
        end
      when Array then obj.map { |v| redact(v) }
      when String then @masker.mask(obj)
      when Numeric
        masked = @masker.mask(obj.to_s)
        masked == obj.to_s ? obj : masked
      else obj
      end
    end

    def body(item)
      item.parts.map { |p| part_text(p) }.join("\n")
    end

    def row(item)
      text = body(item)
      first = text.each_line.map(&:strip).find { |l| !l.empty? && !l.match?(/\A[{\[]\z/) }.to_s
      id = item.pair ? "#{item.id} (+#{item.pair.into}[#{item.pair.index}])" : item.id
      [id, @masker.mask(item.system), module_column(item), item.kind, item.path,
       item.chain.empty? ? '-' : @masker.mask(item.chain), text.split.size, first[0, 70]].join(' | ')
    end

    def module_column(item)
      return '-' unless item.module_name

      @masker.mask(item.module_name)
    end

    def show(item)
      out = ["# id: #{item.id}", "# kind: #{item.kind}   module: #{module_column(item)}   path: #{item.path}"]
      out << "# encoders: #{@masker.mask(item.chain)}" unless item.chain.empty?
      if @scenario.short_secret?(item)
        out << '# note: a secret here is under 3 characters and may appear unmasked in text'
      end
      out.concat(item.comments)
      value_index = -1
      item.parts.each do |part|
        next out << part.label unless part.type == :value

        value_index += 1
        editable = editable?(part)
        out << "--- value #{value_index} (#{editable ? 'editable' : 'read-only'}) ---"
        out << part_text(part, numbered: editable)
        next unless editable

        legend = @masker.spans(part.raw.text).each_with_index.map { |(_, _, l), i| "M#{i + 1}=#{l}" }
        out << "# #{legend.join(' ')}" unless legend.empty?
      end
      out.join("\n")
    end
  end

  # Replaces one value in place, then checks nothing else moved.
  class Editor
    def initialize(scenario, view)
      @scenario = scenario
      @view = view
    end

    def self.check_target!(path)
      real = File.realpath(path)
      root = real[%r{\A(.*)/scenarios/break_escape/safetynet/}, 1]
      unless real.match?(EDITABLE_PATH) && root && File.directory?(File.join(root, 'modules'))
        raise Refused.new('this file is not on the edit allowlist', 4)
      end
      return if File.writable?(real) && File.writable?(File.dirname(real))

      raise Refused.new('this file is read-only', 4)
    end

    # Returns [new source, expected decoded value].
    def plan(raw, text, path:)
      old = raw.text
      spans = @scenario.masker.spans(old)
      raise Refused, 'this value contains [M text; edit it by hand' if old.include?('[M')

      text = text.gsub(/\r\n?/, "\n")
      text = text.chomp if !old.end_with?("\n") && text.end_with?("\n")
      pieces = text.split(/(\[M\d+\])/)
      markers, literals = pieces.partition { |p| p.match?(/\A\[M\d+\]\z/) }
      wanted = (1..spans.size).map { |i| "[M#{i}]" }
      unless markers.sort == wanted.sort && literals.none? { |l| l.include?('[M') }
        raise Refused, 'every [Mn] placeholder must appear exactly once, and no other [M text'
      end

      new_src, expected, restored = splice(raw, pieces, spans)
      check_still_hidden!(expected, restored, path)
      [new_src, expected]
    end

    def apply!(raw, new_src, expected)
      original = @scenario.src
      index = @scenario.values.index { |v| v.equal?(raw) }
      write(new_src)
      return if verified?(raw, index, expected)

      write(original)
      raise Refused.new('edit check failed; the file was restored', 5)
    end

    private

    # Many masks depend on the words round them, so moving a [Mn] can expose it.
    # Text starting { or [ is shown as JSON, which loses that context too.
    def check_still_hidden!(expected, restored, path)
      now = @scenario.masker.spans(expected, path: path)
      hidden = restored.all? { |x, y| now.any? { |a, b, _| a <= x && y <= b } }
      return if hidden && !expected.strip.start_with?('{', '[')

      raise Refused, 'this edit would leave hidden text unmasked; keep the words round each [Mn]'
    end

    def splice(raw, pieces, spans)
      source = @scenario.src[raw.start...raw.stop]
      decoded, offsets = Lexer.decode(source, cdata: raw.cdata)
      raise Refused, 'cannot map this value; edit it by hand' unless decoded == raw.text

      encoded = +''
      expected = +''
      restored = []
      pieces.each do |piece|
        if (n = piece[/\A\[M(\d+)\]\z/, 1])
          a, b = spans[n.to_i - 1]
          encoded << source[offsets[a][0]...offsets[b - 1][1]]
          restored << [expected.length, expected.length + b - a]
          expected << decoded[a...b]
        else
          encoded << encode(piece, raw.cdata)
          expected << piece
        end
      end
      raise Refused, 'a CDATA value cannot contain ]]>' if raw.cdata && encoded.include?(']]>')

      new_src = @scenario.src[0...raw.start] + encoded + @scenario.src[raw.stop..]
      [new_src, expected, restored]
    end

    def encode(text, cdata)
      if text.match?(/[\x00-\x08\x0B\x0C\x0E-\x1F]/)
        raise Refused, 'the new text has control characters XML cannot hold'
      end

      text = text.gsub(/[&<>]/, '&' => '&amp;', '<' => '&lt;', '>' => '&gt;') unless cdata
      text.gsub("\n", @scenario.newline)
    end

    def write(content)
      real = File.realpath(@scenario.path)
      temp = "#{real}.vm_files.#{Process.pid}.tmp"
      File.open(temp, File::WRONLY | File::CREAT | File::EXCL, 0o600) do |f|
        f.binmode
        f.write(content)
        f.flush
        f.fsync
      end
      File.chmod(File.stat(real).mode & 0o7777, temp)
      File.rename(temp, real)
    end

    def verified?(raw, index, expected)
      after = Scenario.new(@scenario.path)
      before_src = @scenario.src
      tail = before_src[raw.stop..]
      return false unless after.src.start_with?(before_src[0...raw.start]) && after.src.end_with?(tail)
      return false unless after.values.size == @scenario.values.size

      same = after.values.each_with_index.all? do |v, i|
        i == index ? v.text == expected : v.full == @scenario.values[i].full
      end
      same && schema_ok?(after.path, before_src)
    rescue StandardError
      false
    end

    # Checks against SecGen's XSD when xmllint and the schema are both there
    # and the original file passed.
    def schema_ok?(path, original)
      real = File.realpath(path)
      xsd = File.join(real[%r{\A(.*)/scenarios/break_escape/safetynet/}, 1].to_s, 'lib/schemas/scenario_schema.xsd')
      return true unless File.file?(xsd)

      quiet = { out: File::NULL, err: File::NULL }
      return true if system('xmllint', '--noout', '--schema', xsd, path, **quiet) != false

      IO.popen(['xmllint', '--noout', '--schema', xsd, '-'], 'w', **quiet) { |io| io.write(original) }
      !$?.success?
    end
  end

  # Command line.
  class Cli
    USAGE = 'Usage: vm_files.rb list|show|set|set-path FILE.xml [ID] [NEWNAME] ' \
            "[--system NAME] [--kind KIND] [--grep RE] [--body] [--from PATH|-]\n" \
            'Reading back an edited value can confirm a guess at a secret; do not use set that way.'

    def initialize(out, err, input)
      @out = out
      @err = err
      @input = input
      @opts = {}
    end

    def run(argv)
      args = parse(argv)
      command, file, *rest = args
      wanted = { 'list' => 0, 'show' => 1, 'set' => 1, 'set-path' => 2 }[command]
      return usage unless wanted && file && rest.size == wanted
      return usage unless File.file?(file)
      return usage if command == 'set' && !@opts[:from]

      Editor.check_target!(file) if command.start_with?('set')
      scenario = Scenario.new(file)
      view = View.new(scenario)
      case command
      when 'list' then list(scenario, view)
      when 'show' then show(scenario, view, rest[0])
      when 'set' then set(scenario, view, rest[0])
      else set_path(scenario, view, rest[0], rest[1])
      end
    rescue OptionParser::ParseError, RegexpError
      usage
    rescue Refused => e
      fail_with(e.message, e.status)
    rescue StandardError, SystemStackError => e
      # Never the message or backtrace: parser errors quote the XML.
      fail_with("cannot process this file (#{e.class.name.split('::').last})", 3)
    end

    private

    def parse(argv)
      parser = OptionParser.new do |o|
        o.on('--system NAME') { |v| @opts[:system] = v }
        o.on('--kind KIND', KINDS) { |v| @opts[:kind] = v }
        o.on('--grep RE') { |v| @opts[:grep] = Regexp.new(v) }
        o.on('--body') { @opts[:body] = true }
        o.on('--from PATH') { |v| @opts[:from] = v }
      end
      parser.parse(argv)
    end

    def usage
      @err.puts USAGE
      2
    end

    def fail_with(message, status)
      @err.puts "vm_files: #{message}"
      status
    end

    def list(scenario, view)
      rows = scenario.items.reject(&:paired).select do |i|
        (!@opts[:system] || i.system == @opts[:system]) && (!@opts[:kind] || i.kind == @opts[:kind])
      end
      rows = rows.map { |i| [i, view.row(i)] }
      rows.select! { |i, row| @opts[:grep].match?("#{row}\n#{view.body(i)}") } if @opts[:grep]
      rows.each { |_, row| @out.puts row }
      @err.puts "#{rows.size} item#{'s' unless rows.size == 1}"
      rows.empty? ? 1 : 0
    end

    # ID or ID:PART => [item, value part or nil]
    def find(scenario, view, id)
      id, index = id.match(/\A(.*\])(?::(\d+))?\z/)&.captures
      item = scenario.items.find { |i| i.id == id }
      return [nil, nil] unless item

      values = item.parts.select { |p| p.type == :value }
      return [item, values[index.to_i]] if index

      editable = values.select { |p| view.editable?(p) }
      [item, editable.size == 1 ? editable.first : nil]
    end

    def show(scenario, view, id)
      item, part = find(scenario, view, id)
      return fail_with('no such id', 1) unless item

      if @opts[:body]
        raise Refused, 'no single editable value here' unless part && view.editable?(part)

        text = view.part_text(part, numbered: true)
      else
        text = view.show(item)
      end
      return 1 if @opts[:grep] && !@opts[:grep].match?(text)

      @opts[:body] ? @out.write(text) : @out.puts(text)
      0
    end

    def set(scenario, view, id)
      item, part = find(scenario, view, id)
      return fail_with('no such id', 1) unless item

      text = @opts[:from] == '-' ? @input.read : read_from(@opts[:from])
      return usage unless text

      replace(scenario, view, item, part, text.dup.force_encoding('UTF-8'))
    end

    def read_from(path)
      File.file?(path) ? File.binread(path) : nil
    end

    def set_path(scenario, view, id, name)
      item, part = find(scenario, view, id)
      return fail_with('no such id', 1) unless item
      raise Refused, 'set-path needs a filename id' unless FILENAME_INPUTS.include?(item.into)

      name = name.dup.force_encoding('UTF-8')
      return usage if !name.valid_encoding? || name.strip.empty? || name.match?(/[\x00-\x1F]/)

      replace(scenario, view, item, part, name)
    end

    # Prints no content: the old text, masked or not, never appears here.
    def replace(scenario, view, item, part, text)
      raise Refused, 'this value cannot be edited here (secret, generated, datastore or JSON)' \
        unless part && view.editable?(part)
      raise Refused, 'the new text is not valid UTF-8' unless text.valid_encoding?

      editor = Editor.new(scenario, view)
      path = FILENAME_INPUTS.include?(item.into) || item.into == 'repo_name'
      new_src, expected = editor.plan(part.raw, text, path: path)
      check_relative!(expected) if FILENAME_INPUTS.include?(item.into)
      before = view.part_text(part, numbered: true).split.size
      editor.apply!(part.raw, new_src, expected)
      number = item.parts.select { |p| p.type == :value }.index { |p| p.equal?(part) }
      @out.puts "changed #{item.id} value #{number}: #{before} -> #{text.split.size} words"
      0
    end

    def check_relative!(name)
      return unless name.strip.start_with?('/', '~') || name.strip.split('/').include?('..')

      raise Refused, 'a filename must be relative, with no ".."'
    end
  end

  def self.run(argv, out: $stdout, err: $stderr, input: $stdin)
    Cli.new(out, err, input).run(argv)
  end
end

exit VmFiles.run(ARGV) if $PROGRAM_NAME == __FILE__
