# frozen_string_literal: true

require 'test_helper'
require_relative '../../scripts/validate_npc_needs'

# ValidateNpcNeeds: affordance.shared and affordance.busyBlocksFitting
class ValidateNeedsSharedPcTest < ActiveSupport::TestCase
  def check(aff, extra = {})
    pc = { 'type' => 'pc', 'id' => 'pc1', 'requiresItem' => 'kit',
           'affordance' => { 'satisfies' => ['social_media'] }.merge(aff) }.merge(extra)
    ValidateNpcNeeds.check({ 'rooms' => { 'hall' => { 'objects' => [pc] } } })
                    .grep(/shared|busyBlocksFitting/)
  end

  test 'valid forms and absence pass' do
    assert_empty check({})
    assert_empty check({ 'shared' => true, 'busyBlocksFitting' => true })
    assert_empty check({ 'busyBlocksFitting' => { 'hint' => 'Wait.', 'of' => 'pc1' } })
  end

  test 'wrong types are errors' do
    [{ 'shared' => 'yes' }, { 'busyBlocksFitting' => 'yes' }, { 'busyBlocksFitting' => { 'hint' => 3 } },
     { 'busyBlocksFitting' => { 'of' => 'nothing' } }].each do |aff|
      assert(check(aff).any? { |i| i.include?('ERROR') }, aff.inspect)
    end
  end

  test 'shared with owner is an error' do
    assert(check({ 'shared' => true }, { 'owner' => 'ann' }).any? { |i| i.include?('ERROR') })
  end

  test 'a shared desk is a place for anyone, unless its policy blocks social media' do
    pc = { 'type' => 'pc', 'id' => 'pc1', 'workstation' => true,
           'affordance' => { 'satisfies' => ['social_media'], 'shared' => true } }
    npc = { 'id' => 'ann', 'needs' => { 'social_media' => {} } }
    data = { 'rooms' => { 'hall' => { 'objects' => [pc], 'npcs' => [npc] } } }
    places = ->(d) { BreakEscape::AccessWork.places(d, npc, 'social_media') }
    assert_equal ['pc1'], places.call(data)
    blocked = data.merge('defaultPolicy' => 'strict', 'policies' => { 'strict' => { 'social' => 'blocked' } })
    assert_empty places.call(blocked)
    pc['affordance'].delete('shared')
    assert_empty places.call(data)
  end

  test 'a shared, social-blocked PC is no social_media target' do
    pc = { 'type' => 'pc', 'id' => 'pc1', 'workstation' => true,
           'affordance' => { 'satisfies' => ['social_media'], 'shared' => true } }
    npc = { 'id' => 'ann', 'phone' => false,
            'needs' => { 'social_media' => { 'decayPerMin' => 1, 'urgentAt' => 30, 'initial' => 90 } } }
    data = { 'rooms' => { 'hall' => { 'objects' => [pc], 'npcs' => [npc] } },
             'defaultPolicy' => 'strict', 'policies' => { 'strict' => { 'social' => 'blocked' } } }
    missing = ->(d) { ValidateNpcNeeds.check(d).grep(/social_media' has no object/) }
    assert_equal 1, missing.call(data).size
    assert_empty missing.call(data.except('defaultPolicy', 'policies'))
  end

  test 'warns for a sitter the story holds, and for anyone at home on a shared PC' do
    pc = { 'type' => 'pc', 'id' => 'pc1', 'requiresItem' => 'kit',
           'affordance' => { 'satisfies' => ['work'], 'busyBlocksFitting' => true } }
    npc = { 'id' => 'ann', 'needsHome' => 'pc1' }
    data = { 'rooms' => { 'hall' => { 'objects' => [pc], 'npcs' => [npc] } } }
    warned = -> { ValidateNpcNeeds.check(data).grep(/sits at 'pc1'/) }
    assert_empty warned.call
    npc['eventMappings'] = [{ 'eventPattern' => 'x', 'needs' => 'suspend_at_post' }]
    assert_equal 1, warned.call.size
    npc['eventMappings'] = [{ 'eventPattern' => 'x', 'needs' => 'suspend' }]
    assert_equal 1, warned.call.size
    pc['affordance'].delete('busyBlocksFitting')
    assert_empty warned.call
    pc['affordance']['shared'] = true
    assert_equal 1, warned.call.size
    npc.delete('eventMappings')
    assert_equal 1, warned.call.size
  end

  test 'pace floors count a shared desk for anyone the room limits let in, and never as restoring 0' do
    pc = { 'type' => 'pc', 'id' => 'pc1', 'workstation' => true,
           'affordance' => { 'satisfies' => ['social_media'], 'shared' => true, 'useSeconds' => 5, 'restores' => 10 } }
    near = { 'id' => 'ann', 'needs' => { 'social_media' => { 'decayPerMin' => 1, 'urgentAt' => 30 } } }
    far = near.merge('id' => 'bob')
    data = { 'rooms' => { 'hall' => { 'objects' => [pc], 'npcs' => [near] }, 'shed' => { 'npcs' => [far] } } }
    work = BreakEscape::AccessWork
    # An honest post: the client lets bob use the PC, restores 10, and is urgent again after 600 s
    assert_equal work.post_floor(data, near), work.post_floor(data, far)
    assert_operator work.post_floor(data, far), :<=, 600
    # Far too fast is still refused
    assert_operator work.post_floor(data, far), :>, 60
    assert_equal work.use_floor(data, near, 'social_media'), work.use_floor(data, far, 'social_media')

    # A room the limits keep bob out of does not loosen his floor
    alone = { 'rooms' => { 'shed' => { 'npcs' => [far] } } }
    [{ 'needsRooms' => ['shed'] }, { 'needsAvoidRooms' => ['hall'] }].each do |leash|
      kept = far.merge(leash)
      data['rooms']['shed']['npcs'] = [kept]
      assert_equal work.post_floor(alone, far), work.post_floor(data, kept), leash.inspect
    end
    data['rooms']['shed']['npcs'] = [far]
    data['rooms']['hall']['needsPrivateTo'] = ['ann']
    assert_equal work.post_floor(alone, far), work.post_floor(data, far)

    pc['affordance'].delete('restores')
    assert_operator work.post_floor(data, near), :>, 0
  end
end
