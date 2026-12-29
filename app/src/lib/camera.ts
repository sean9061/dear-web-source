// Opening the camera for AR. Both prompts need the tap: the motion sensor first (iPhone), then the camera.
export const loadAr = () => import('@/ar/ArSession');
export interface Camera { stream: MediaStream; useSensor: boolean }

export async function openCamera(): Promise<Camera> {
  const useSensor = await (await loadAr()).requestMotionSensor();
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', aspectRatio: 16 / 9, width: { ideal: 1280 } }, audio: false });
  return { stream, useSensor };
}
