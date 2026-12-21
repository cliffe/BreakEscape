# frozen_string_literal: true

require 'minitest/autorun'
require 'json'
require 'json-schema'

# fingerprintSurface values the dusting minigame knows (SURFACES in dusting-model.js).
class ScenarioSchemaFingerprintSurfaceTest < Minitest::Test
  SCHEMA = JSON.parse(File.read(File.expand_path('../../scripts/scenario-schema.json', __dir__)))

  def surface_schema
    stack = [SCHEMA]
    until stack.empty?
      node = stack.pop
      case node
      when Hash
        return node['fingerprintSurface'] if node['fingerprintSurface']

        stack.concat(node.values)
      when Array
        stack.concat(node)
      end
    end
    nil
  end

  def errors(value)
    JSON::Validator.fully_validate(surface_schema, value)
  end

  def test_all_surfaces_accepted
    %w[glossy_light glass glossy_dark textured].each { |v| assert_empty errors(v), v }
  end

  def test_unknown_surface_refused
    refute_empty errors('mirror')
  end
end
