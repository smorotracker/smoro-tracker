Pod::Spec.new do |s|
  s.name           = 'PlaceSearch'
  s.version        = '1.0.0'
  s.summary        = 'Finds named places (like wholesalers) near a spot using Apple Maps.'
  s.description    = 'Smoro local module: MKLocalSearch around a coordinate.'
  s.license        = 'MIT'
  s.author         = 'Smoro'
  s.homepage       = 'https://github.com/smorotracker/smoro-tracker'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }
  s.frameworks = 'MapKit'
  s.source_files = '**/*.{h,m,mm,swift}'
end
