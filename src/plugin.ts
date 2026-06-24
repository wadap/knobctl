import streamDeck from "@elgato/streamdeck";

import { CommandDial } from "./actions/command-dial";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new CommandDial());

streamDeck.connect();
