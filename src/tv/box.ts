/** What the Android app around the page adds. In any other browser it isn't there. The other side is Bridge in android/…/MainActivity.java. */
interface Box {
  /** False when the app isn't on this TV, or isn't one that guests may open. */
  open(app: string): boolean;
  /** Who is staying, as a number that changes at check-out. A new one signs the last guest out of the apps. */
  stay(id: string): void;
  keep(saved: string): void;
  kept(): string;
}
export const box = (): Box | undefined => (globalThis as { GMTV?: Box }).GMTV;
