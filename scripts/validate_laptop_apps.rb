# frozen_string_literal: true

# Laptop apps (EH1 laptop plan s3, public/break_escape/js/minigames/container/laptop-apps.js).
# One entry point, check_laptop_apps, called by scripts/validate_scenario.rb. A laptopDesktop
# laptop is carried: never droppable. It may itself hold the capture log (holds); its tray badge
# stays the sum of its apps' badges. Each laptopApp names a known kind,
# sits inside a laptopDesktop laptop, and has at most one showWhen condition.

LAPTOP_APP_KINDS = %w[networks network-view wifi-panel capture-log cracker rogue-ap page-builder osint-browser mail blank-card notebook].freeze
LAPTOP_SHOW_WHEN_KEYS = %w[global item itemType arrived hasContent].freeze
# The kinds with a content test (laptop-apps.js), the only ones hasContent can show
LAPTOP_CONTENT_KINDS = %w[capture-log cracker page-builder blank-card].freeze

def laptop_apps_walk(node, path, inside_laptop, &block)
  case node
  when Hash
    block.call(node, path, inside_laptop)
    node.each do |k, v|
      # Only the laptop's own contents are its apps: a folder inside it is not the desktop
      laptop_apps_walk(v, "#{path}.#{k}", k == 'contents' && node['laptopDesktop'] == true, &block)
    end
  when Array
    node.each_with_index { |v, i| laptop_apps_walk(v, "#{path}[#{i}]", inside_laptop, &block) }
  end
end

def laptop_app_issues(app, where, err)
  unless app.is_a?(Hash)
    err.call("#{where}: laptopApp must be an object")
    return
  end
  kind = app['kind']
  unless LAPTOP_APP_KINDS.include?(kind)
    err.call("#{where}: laptopApp.kind #{kind.inspect} is not one of #{LAPTOP_APP_KINDS.join(', ')}")
  end
  show = app['showWhen']
  if show
    keys = show.is_a?(Hash) ? (show.keys & LAPTOP_SHOW_WHEN_KEYS) : []
    if keys.size != 1
      err.call("#{where}: laptopApp.showWhen needs exactly one of #{LAPTOP_SHOW_WHEN_KEYS.join(', ')} " \
               '(an unknown condition keeps the app hidden)')
    end
    if show.is_a?(Hash) && show.key?('hasContent')
      err.call("#{where}: laptopApp.showWhen.hasContent must be true") unless show['hasContent'] == true
      unless LAPTOP_CONTENT_KINDS.include?(kind)
        err.call("#{where}: laptopApp.showWhen.hasContent works only on #{LAPTOP_CONTENT_KINDS.join(', ')} " \
                 "(a #{kind} app would never show)")
      end
    end
  end
  badge = app['badge']
  err.call("#{where}: laptopApp.badge must be a short non-empty string") if !badge.nil? && !(badge.is_a?(String) && !badge.empty? && badge.size <= 64)
end

LAPTOP_ASSET_ROOT = File.expand_path('../public/break_escape', __dir__)

# laptopWallpaper (laptop-home.js): a PNG under assets/ that exists; anything else is not drawn
def laptop_wallpaper_issue(path)
  unless path.is_a?(String) && path.match?(%r{\Aassets/[A-Za-z0-9_\-/]+\.png\z}) && !path.include?('//')
    return "laptopWallpaper #{path.inspect} must be a .png path under assets/"
  end

  "laptopWallpaper #{path} does not exist" unless File.file?(File.join(LAPTOP_ASSET_ROOT, path))
end

def check_laptop_apps(json_data)
  issues = []
  return issues unless json_data.is_a?(Hash)

  err = ->(msg) { issues << "❌ ERROR: laptop apps: #{msg}" }
  warn = ->(msg) { issues << "⚠️ WARNING: laptop apps: #{msg}" }

  laptop_apps_walk(json_data, '$', false) do |node, path, inside_laptop|
    where = node['id'].is_a?(String) ? "'#{node['id']}'" : path
    if node.key?('laptopWallpaper')
      issue = laptop_wallpaper_issue(node['laptopWallpaper'])
      err.call("#{where}: #{issue}") if issue
    end
    if node['laptopDesktop'] == true
      err.call("#{where}: a laptopDesktop laptop is carried and must not be droppable") if node['droppable'] == true
      if node.key?('locked') && node['locked'] == false
        err.call("#{where}: remove \"locked\": false from this laptopDesktop laptop. With it the game asks the " \
                 'server for the contents, is refused (403) and the desktop does not open; leave locked out')
      end
      apps = Array(node['contents']).select { |c| c.is_a?(Hash) && c.key?('laptopApp') }
      warn.call("#{where}: laptopDesktop laptop has no laptopApp items in its contents") if apps.empty?
    end
    next unless node.key?('laptopApp')

    laptop_app_issues(node['laptopApp'], where, err)
    warn.call("#{where}: laptopApp is only read inside the contents of a laptopDesktop laptop; here it does nothing") unless inside_laptop
  end
  issues
end
