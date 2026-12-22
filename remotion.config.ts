// Applies to the Remotion CLI (studio and render). All options: https://remotion.dev/docs/config
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setChromiumOpenGlRenderer("angle");
// Project folders are served as static files: staticFile("<name>/voice.mp3").
Config.setPublicDir("projects");
// Low free RAM on the target machine: keep parallel browser tabs modest.
Config.setConcurrency(2);
