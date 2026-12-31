import { createCompanion } from "@mods/kit/react";
import { protocol } from "./protocol.ts";

export const { mount, useTopic, useLink, useCommand, useGameFile } = createCompanion(protocol);
