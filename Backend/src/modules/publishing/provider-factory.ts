import type { Config } from "../../config.js";
import { AwsPublishingProvider } from "./aws-provider.js";
import { MockPublishingProvider } from "./mock-provider.js";
import type { PublishingProvider } from "./provider.js";

type Logger = {
  info: (obj: unknown, msg?: string) => void;
  warn: (obj: unknown, msg?: string) => void;
  error?: (obj: unknown, msg?: string) => void;
};

export function createPublishingProvider(config: Config, logger: Logger): PublishingProvider {
  if (config.PUBLISH_DRIVER === "aws") {
    return new AwsPublishingProvider(config, logger);
  }
  return new MockPublishingProvider();
}
