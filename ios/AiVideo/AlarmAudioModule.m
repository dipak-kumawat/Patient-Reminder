#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(AlarmAudioModule, NSObject)

RCT_EXTERN_METHOD(
  playAlarmSound:(NSString *)soundId
  loop:(BOOL)loop
  resolver:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

RCT_EXTERN_METHOD(
  stopAlarmSound:(RCTPromiseResolveBlock)resolve
  rejecter:(RCTPromiseRejectBlock)reject
)

@end
