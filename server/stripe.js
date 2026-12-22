import Stripe from "stripe";
import { DOMParser } from "linkedom";
import { transcribe } from "../src/musicxml.js";

export const createStripe = (key) =>
  new Stripe(key, { timeout: 5000, maxNetworkRetries: 1 });
export const validate = (xml) => transcribe(xml, DOMParser);
