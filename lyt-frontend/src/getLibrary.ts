export function getLibrary(provider: any) {
  // 直接返回原始 provider（MetaMask 注入的 window.ethereum）
  return provider;
}