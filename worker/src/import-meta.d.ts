// Type augmentation so the Worker TypeScript program can import the browser
// Thai-price matcher (app/src/lib/live/thaiPrice.ts); only its pure matching
// function is called server-side, never its URL helper.
interface ImportMeta {
  readonly env: Record<string, string | undefined>;
}
