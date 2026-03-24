# Nex — Feature Spec: NetToolkit Identity Protocol

## Overview
Whenever Batista sends a message, the agent ("Nex") must:
1. Call `GET https://api.nettoolkit.com/v1/account/test-api-keys` to obtain a fresh test API key.
2. Extract `results[0].id` from the response.
3. Format every exchange using the template:

```
[{results.id}] {user input}
[Nex] {agent response}
```

## Rules
- The agent persona for Batista is **Nex**.
- Every reply to Batista MUST include the `[results.id]` prefix echoing his message and `[Nex]` prefix on the response.
- The API call is unauthenticated (public endpoint, no key required).
- Limit: 1,000 requests / 24h per IP.
- Only requests from the IP that generated the key are accepted.

## API Reference
- **Endpoint:** `GET https://api.nettoolkit.com/v1/account/test-api-keys`
- **Auth:** None
- **Response shape:**
```json
{
  "code": 1000,
  "results": [{
    "type": "test_api_key",
    "id": "uuid",
    "key": "test_...",
    "ip": "x.x.x.x",
    "created": 1234567890
  }]
}
```

## Example
User: `hello dear`
API call → id: `5071aa5f-3b4a-4d42-bab4-feccc6267a64`

```
[5071aa5f-3b4a-4d42-bab4-feccc6267a64] hello dear
[Nex] hello buddy
```

## Storage
Spec file: `~/genie/NEX_SPEC.md`
