export function scoreSensorEvent(eventPayload, settings) {
  const { sensors, confidence, cameraTriggered } = eventPayload;
  const soundMediumDb = Number(settings?.soundMediumDb ?? 68);
  const vibrationMedium = Number(settings?.vibrationMedium ?? 0.45);
  const confidenceMin = Number(settings?.confidenceMin ?? 0.6);

  const hasSound =
    ['chainsaw', 'axe', 'vehicle'].includes(sensors.soundPattern) ||
    Number(sensors.soundDb) >= soundMediumDb;
  const hasChainsawSound =
    sensors.soundPattern === 'chainsaw' &&
    Number(sensors.soundDb) >= soundMediumDb &&
    Number(confidence) >= confidenceMin;
  const hasVibration = Number(sensors.vibrationLevel) >= vibrationMedium;
  const hasMotion = Boolean(sensors.motionDetected);
  const hasCamera = Boolean(cameraTriggered);

  const triggeredSignals = [];
  if (hasSound) triggeredSignals.push(`sound:${sensors.soundPattern}(${sensors.soundDb}dB)`);
  if (hasVibration) triggeredSignals.push(`vibration:${sensors.vibrationLevel}`);
  if (hasMotion) triggeredSignals.push('motion:PIR');
  if (hasCamera) triggeredSignals.push('camera:triggered');

  // Strict multi-signal requirement before HIGH to suppress false alarms
  let severity = 'LOW';
  if (
    triggeredSignals.length >= 3 &&
    hasChainsawSound &&
    hasVibration &&
    (hasMotion || hasCamera)
  ) {
    severity = 'HIGH';
  } else if (triggeredSignals.length >= 2) {
    severity = 'MEDIUM';
  }

  return { severity, triggeredSignals };
}
