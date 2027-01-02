# frozen_string_literal: true

require 'test_helper'
require 'tmpdir'
require_relative '../../scripts/validate_social'
require_relative '../../scripts/validate_npc_needs'

# The validator rules for the email route of "call someone away" (a callAway ask)
class ValidateCallawayEmailTest < ActiveSupport::TestCase
  def person(id)
    { 'id' => id, 'needsHome' => "#{id}_pc", 'needsKnownRooms' => { 'store' => ['called_away'], 'yard' => ['called_away'] },
      'needs' => { 'called_away' => { 'decayPerMin' => 0.01, 'urgentAt' => 50 } } }
  end

  def source(id)
    { 'id' => id, 'type' => 'servers', 'affordance' => { 'satisfies' => 'called_away', 'restores' => 100, 'useSeconds' => 60 } }
  end

  def target(id, room_npc)
    { 'id' => id, 'inRoom' => room_npc, 'templateSets' => { 'ask' => ['visit'] },
      'replies' => { 'busy' => "Can't get away just now.", 'byChoice' => { 'visit' => 'Let me see.' } } }
  end

  def scenario
    {
      'startRoom' => 'office',
      'rooms' => {
        'office' => {
          'connections' => { 'east' => 'store', 'north' => 'yard' },
          'objects' => [{ 'id' => 'ann_pc', 'type' => 'pc' }, { 'id' => 'bo_pc', 'type' => 'pc' }],
          'npcs' => [person('ann'), person('bo')]
        },
        'store' => { 'connections' => { 'west' => 'office' }, 'objects' => [source('rack')] },
        'yard' => { 'connections' => { 'south' => 'office' }, 'objects' => [] }
      },
      'social' => {
        'templates' => { 'visit' => { 'part' => 'ask', 'callAway' => true } },
        'phishTargets' => [target('ann_mail', 'ann')]
      }
    }
  end

  def ann_mail(json)
    json['social']['phishTargets'][0]
  end

  def social_issues(repo_root: Rails.root)
    json = scenario
    yield json if block_given?
    ValidateSocial.check(json, repo_root: repo_root).select { |i| i.include?('callAway') }
  end

  def shared_ask_issues
    json = scenario
    json['social']['phishTargets'] << target('bo_mail', 'bo')
    yield json if block_given?
    ValidateNpcNeeds.check(json).select { |i| i.include?('callAway template') }
  end

  def assert_error(out, text)
    assert_equal 1, out.size, out.join("\n")
    assert ValidateSocial.error?(out.first), out.first
    assert_includes out.first, text
  end

  test 'a well set up marked ask passes' do
    assert_empty social_issues
  end

  test 'no replies.busy says what to write' do
    assert_error social_issues { |j| ann_mail(j)['replies'].delete('busy') }, 'add the one line they email back'
  end

  test 'no inRoom' do
    assert_error social_issues { |j| ann_mail(j).delete('inRoom') }, 'has no inRoom'
  end

  test 'inRoom person without the need' do
    assert_error social_issues { |j| j['rooms']['office']['npcs'][0].delete('needs') }, 'has no needs.called_away'
  end

  test 'serverJudge target' do
    assert_error social_issues { |j| ann_mail(j)['serverJudge'] = true }, 'is serverJudge'
  end

  test 'mark on a template that is not an ask' do
    assert_error social_issues { |j| j['social']['templates']['hi'] = { 'part' => 'pretext', 'callAway' => true } },
                 "its part is 'pretext'"
  end

  test 'an unmarked ask needs none of it' do
    assert_empty(social_issues do |j|
      j['social']['templates']['visit'].delete('callAway')
      ann_mail(j).delete('replies')
      ann_mail(j).delete('inRoom')
    end)
  end

  test 'a marked ask with no byChoice line warns; a character target needs none' do
    [nil, {}, { 'visit' => { 'sentLine' => 'Sent.' } }, { 'other' => 'Hello.' }].each do |by_choice|
      out = social_issues { |j| ann_mail(j)['replies']['byChoice'] = by_choice }
      assert_equal 1, out.size, out.join("\n")
      assert_not ValidateSocial.error?(out.first), out.first
      assert_includes out.first, 'add a byChoice line that promises nothing'
      assert_includes out.first, 'replies.byChoice.visit'
    end
    assert_empty social_issues { |j| ann_mail(j)['replies']['byChoice'] = { 'visit' => { 'landed' => 'Let me see.' } } }
    assert_empty(social_issues do |j|
      ann_mail(j)['replies'].delete('byChoice')
      ann_mail(j)['character'] = 'nobody'
    end)
  end

  test "a character target's ink must read email_call_away" do
    Dir.mktmpdir do |dir|
      run = lambda do |ink|
        File.write(File.join(dir, 'ann.ink'), ink)
        social_issues(repo_root: dir) do |j|
          ann_mail(j)['character'] = 'ann_c'
          j['social']['characters'] = { 'ann_c' => { 'emailRecord' => { 'storyPath' => 'ann.json' } } }
        end
      end
      assert_error run.call("VAR email_call_away = false\n// email_call_away\n-> END\n"), 'never reads email_call_away'
      assert_empty run.call("VAR email_call_away = false\n{email_call_away: On my way.}\n-> END\n")
    end
  end

  test 'one marked ask shared by targets who walk to the same room passes' do
    assert_empty shared_ask_issues
  end

  test 'one marked ask shared by targets who walk to different rooms' do
    out = shared_ask_issues do |j|
      j['rooms']['yard']['objects'] << source('gate')
      j['rooms']['office']['npcs'][0]['needsKnownRooms'] = { 'store' => ['called_away'] }
      j['rooms']['office']['npcs'][1]['needsKnownRooms'] = { 'yard' => ['called_away'] }
    end
    assert_equal 1, out.size, out.join("\n")
    assert_includes out.first, 'WARNING'
    assert_includes out.first, 'ann_mail to store, bo_mail to yard'
  end
end
