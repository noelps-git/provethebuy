import { PostHog } from "posthog-node";

const projectToken = process.env.POSTHOG_PROJECT_TOKEN;
const host = process.env.POSTHOG_HOST;
const missingConfiguration = !projectToken ? "POSTHOG_PROJECT_TOKEN" : !host ? "POSTHOG_HOST" : null;

if (missingConfiguration && process.env.NODE_ENV !== "production") {
  console.warn(`${missingConfiguration} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingConfiguration} is configured`);
}

export const posthog = missingConfiguration
  ? null
  : new PostHog(projectToken, {
      host,
      enableExceptionAutocapture: true,
      requestTimeout: 2000,
      fetchRetryCount: 0,
      logs: { serviceName: "provethebuy-playground" },
    });

export const posthogLog = posthog?.logger;
