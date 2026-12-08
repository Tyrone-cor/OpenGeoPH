import { buildApp } from "./app.ts";
import { config } from "./config.ts";
const settings = config();
const app = await buildApp(settings);
for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
        app.close().catch((error) => {
            app.log.error(error);
            process.exitCode = 1;
        });
    });
try {
    await app.listen({ port: settings.port, host: settings.host });
} catch (error) {
    app.log.error(error);
    await app.close();
    process.exitCode = 1;
}
