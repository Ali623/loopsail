# Queue

Run `node checks.mjs` and `node api.mjs`. In another terminal create, finish and list tasks.

```sh
curl -X POST http://127.0.0.1:4180/tasks -d '{"title":"Take a walk"}'
curl -X POST http://127.0.0.1:4180/tasks/1/finish
curl http://127.0.0.1:4180/tasks
```

Local in-memory learning example. Anyone with local access can change tasks. Stop with Ctrl+C. Restarting clears the list.
