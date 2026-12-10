Pod::Spec.new do |s|
  s.name           = 'SmoroIntents'
  s.version        = '1.0.0'
  s.summary        = 'Siri and Shortcuts clock on and off'
  s.description    = 'Passes App Intent clock actions to JS.'
  s.license        = 'MIT'
  s.author         = 'Smoro'
  s.homepage       = 'https://github.com/smorotracker/smoro-tracker'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
end
