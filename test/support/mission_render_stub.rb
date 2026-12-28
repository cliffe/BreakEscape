# frozen_string_literal: true

require 'json'

# A test's own scenario in place of a mission's render: Mission#generate_scenario_data answers a copy of
# Thread.current[key] while that is set. Installed per test and put back in teardown. Never Mission.prepend: a prepended
# method stays for the whole process, and a later test that swaps the method (instance_method, then define_method to put
# it back) saves the prepended one and leaves its `super` with nowhere to go.
module MissionRenderStub
  def self.included(base)
    base.extend(ClassMethods)
  end

  module ClassMethods
    def render_stub(key)
      setup do
        original = @render_stub_original = BreakEscape::Mission.instance_method(:generate_scenario_data)
        BreakEscape::Mission.send(:define_method, :generate_scenario_data) do |*args|
          sc = Thread.current[key]
          sc ? JSON.parse(JSON.generate(sc)) : original.bind(self).call(*args)
        end
      end

      teardown do
        Thread.current[key] = nil
        BreakEscape::Mission.send(:define_method, :generate_scenario_data, @render_stub_original)
      end
    end
  end
end
