import { InjectedConnector } from "@web3-react/injected-connector";

// 只允许 Sepolia，chainId: 11155111
export const injected = new InjectedConnector({
  supportedChainIds: [11155111],
});