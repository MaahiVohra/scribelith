# API

1. Check `response.ok` before parsing.
2. Validate with Zod on the client and the server.
3. Pass an `AbortSignal` to each request.
4. Send the protocol header and one idempotency key per write.
