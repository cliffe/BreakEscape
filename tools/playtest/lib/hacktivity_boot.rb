# What Hacktivity's bin/rails does, with the Redis guard between Bundler and the app. Run from
# the Hacktivity folder by hacktivity_store.rb: ruby hacktivity_boot.rb runner SCRIPT ARGS
APP_PATH = File.join(Dir.pwd, 'config/application')
require File.join(Dir.pwd, 'config/boot')
require_relative 'redis_write_guard'
require 'rails/commands'
