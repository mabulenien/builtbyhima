Pod::Spec.new do |s|
  s.name           = 'WatchBridge'
  s.version        = '1.0.0'
  s.summary        = 'Sends today\'s BuiltByHima workout to the Apple Watch app'
  s.description    = 'Sends today\'s BuiltByHima workout to the Apple Watch app over WatchConnectivity'
  s.license        = 'MIT'
  s.author         = 'BuiltByHima'
  s.homepage       = 'https://github.com/mabulenien/builtbyhima'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/mabulenien/builtbyhima.git' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WatchConnectivity'
  s.source_files   = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
end
