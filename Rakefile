require "rake/testtask"

Rake::TestTask.new(:plugins) do |task|
  task.libs << "test"
  task.pattern = "test/plugins/**/*_test.rb"
  task.warning = false
end

desc "Build and run all site checks"
task :test do
  sh "npm run check"
end

task :default => :test
