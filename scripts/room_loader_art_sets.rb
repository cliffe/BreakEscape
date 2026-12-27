# frozen_string_literal: true

# The source of systems/art-sets.js without its comments, for the readers of tilemapTiledJSON('<type>', 'rooms/...')
# lines: the doc comment shows such a line with placeholders, and a commented-out map registers nothing.
# Returns '' when the file is absent.
def art_sets_loader_source(repo_root)
  path = File.join(repo_root, 'public/break_escape/js/systems/art-sets.js')
  return '' unless File.exist?(path)

  File.read(path, encoding: 'UTF-8')
      .gsub(%r{^[ \t]*/\*.*?\*/}m, '')
      .gsub(%r{(^|[ \t])//.*$}, '\\1')
end
