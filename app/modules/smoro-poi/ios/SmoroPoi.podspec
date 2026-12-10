Pod::Spec.new do |s|
  s.name           = 'SmoroPoi'
  s.version        = '1.0.0'
  s.summary        = 'Nearby businesses from Apple Maps'
  s.description    = 'Looks up points of interest near a spot with MapKit, on the phone.'
  s.license        = 'MIT'
  s.author         = 'Smoro'
  s.homepage       = 'https://github.com/smorotracker/smoro-tracker'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'MapKit'
  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'SWIFT_COMPILATION_MODE' => 'wholemodule' }
end
