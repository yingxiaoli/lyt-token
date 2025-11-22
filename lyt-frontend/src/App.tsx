// src/App.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useWeb3React } from "@web3-react/core";
import { injected } from "./connectors";
import {
  BrowserProvider,
  Contract,
  formatUnits,
  parseUnits,
} from "ethers";
import { useToast } from "./components/Toast";
import tokenArtifact from "./abi/LiyingToken.json";
import "./App.css";

const TOKEN_ADDRESS = "0xD5E803Fdf734674266ECAE9cC134Ea0b9772980e";

const SUBGRAPH_URL =
  "https://api.studio.thegraph.com/query/1716245/liying-token-sepolia/v0.0.1";

const TOKEN_ABI = (tokenArtifact as any).abi || tokenArtifact;

type Transfer = {
  id: string;
  from: string;
  to: string;
  value: string;
  txHash: string;
  timestamp: string;
};

type TabKey = "all" | "mine";

function App() {
  const { active, account, library, activate, deactivate } =
    useWeb3React<any>();
  const toast = useToast();
  const [balance, setBalance] = useState<string>("0");
  const [isBalanceLoading, setIsBalanceLoading] = useState(false);

  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [isTransfersLoading, setIsTransfersLoading] = useState(false);

  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [isSending, setIsSending] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>("all");

  const shortAddress = useMemo(() => {
    if (!account) return "";
    return `${account.slice(0, 6)}...${account.slice(-4)}`;
  }, [account]);
  useEffect(() => {
    if (!library?.on) return;

    const handleAccountsChanged = (accounts: string[]) => {
      console.log("MetaMask accounts changed:", accounts);
      if (accounts.length > 0) {
        // 自动重新激活
        activate(injected);
      }
    };

    library.on("accountsChanged", handleAccountsChanged);

    return () => {
      library.removeListener("accountsChanged", handleAccountsChanged);
    };
  }, [library, activate]);
  const connectWallet = async () => {
    try {
      await activate(injected);
    } catch (e) {
      console.error(e);
      toast.show("info", "请先连接 MetaMask");
    }
  };

  const disconnectWallet = () => {
    deactivate();
  };

  // 1. 从链上读取当前账户 LYT 余额
  useEffect(() => {
    const loadBalance = async () => {
      if (!active || !account || !library) return;
      setIsBalanceLoading(true);
      try {
        const provider = new BrowserProvider(library as any);
        const contract = new Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
        const bn = await contract.balanceOf(account);
        setBalance(formatUnits(bn, 18));
      } catch (e) {
        console.error(e);
      } finally {
        setIsBalanceLoading(false);
      }
    };

    loadBalance().catch(console.error);
  }, [active, account, library]);

  // 2. 从 The Graph 读取 Transfer 列表
  const loadTransfers = async () => {
    setIsTransfersLoading(true);
    try {
      const query = `
        {
          transfers(first: 50, orderBy: timestamp, orderDirection: desc) {
            id
            from
            to
            value
            txHash
            timestamp
          }
        }
      `;

      const res = await fetch(SUBGRAPH_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });

      const json = await res.json();
      if (json.errors) {
        console.error(json.errors);
        alert("Subgraph 查询错误，详情见控制台");
        return;
      }

      setTransfers(json.data.transfers);
    } catch (e) {
      console.error(e);
      alert("加载转账列表失败");
    } finally {
      setIsTransfersLoading(false);
    }
  };

  useEffect(() => {
    loadTransfers().catch(console.error);
  }, []);

  // 3. 发送 LYT
  const sendToken = async () => {
    if (!active || !account || !library) {
      alert("请先连接钱包");
      return;
    }
    if (!to || !amount) {
      alert("请输入收款地址和数量");
      return;
    }

    try {
      setIsSending(true);
      const provider = new BrowserProvider(library as any);
      const signer = await provider.getSigner();
      const contract = new Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);

      const value = parseUnits(amount, 18);
      const tx = await contract.transfer(to, value);
      await tx.wait();

      toast.show("success", `转账成功！Tx: ${tx.hash}...`);
      // 清空输入
      setTo("");
      setAmount("");

      // 更新余额 & 列表
      const bn = await contract.balanceOf(account);
      setBalance(formatUnits(bn, 18));
      loadTransfers().catch(console.error);
    } catch (e: any) {
      console.error(e);
      toast.show("error", "转账失败，请检查交易");
    } finally {
      setIsSending(false);
    }
  };

  // 4. “我的转账”过滤：from 或 to 中包含当前账号
  const myTransfers = useMemo(() => {
    if (!account) return [];
    const lower = account.toLowerCase();
    return transfers.filter(
      (t) =>
        t.from.toLowerCase() === lower || t.to.toLowerCase() === lower
    );
  }, [transfers, account]);

  const shownTransfers = activeTab === "all" ? transfers : myTransfers;

  const formatTime = (ts: string) => {
    if (!ts) return "";
    const ms = Number(ts) * 1000;
    if (Number.isNaN(ms)) return ts;
    return new Date(ms).toLocaleString();
  };

  const formatValuePretty = (v: string) => {
    try {
      return `${formatUnits(v, 18)} LYT`;
    } catch {
      return v;
    }
  };

  const openTxOnEtherscan = (hash: string) => {
    const url = `https://sepolia.etherscan.io/tx/${hash}`;
    window.open(url, "_blank");
  };

  return (
    <div className="lyt-app">
      {/* 顶部导航 */}
      <header className="lyt-header">
        <div className="lyt-logo">LiyingToken Explorer</div>
        <div className="lyt-header-right">
          <span className="lyt-network-pill">Network: Sepolia</span>
          {active ? (
            <div className="lyt-account-pill">
              <span className="lyt-dot lyt-dot-online" />
              <span>{shortAddress}</span>
              <button
                className="lyt-link-button"
                onClick={disconnectWallet}
              >
                断开
              </button>
            </div>
          ) : (
            <button className="lyt-primary-button" onClick={connectWallet}>
              连接 MetaMask
            </button>
          )}
        </div>
      </header>

      {/* 主体布局 */}
      <main className="lyt-main">
        {/* 左侧：钱包 & 发送 */}
        <section className="lyt-left-column">
          <div className="lyt-card">
            <h2 className="lyt-card-title">我的钱包</h2>
            {active ? (
              <>
                <div className="lyt-label">地址</div>
                <div className="lyt-address">{account}</div>
                <div className="lyt-label">LYT 余额</div>
                <div className="lyt-balance">
                  {isBalanceLoading ? "加载中..." : `${balance} LYT`}
                </div>
              </>
            ) : (
              <div className="lyt-muted">
                尚未连接钱包，请点击右上角「连接 MetaMask」。
              </div>
            )}
          </div>

          <div className="lyt-card">
            <h2 className="lyt-card-title">发送 LYT</h2>
            {!active && (
              <div className="lyt-muted">
                请先连接钱包，才能发送 LYT。
              </div>
            )}
            {active && (
              <>
                <label className="lyt-input-label">
                  收款地址
                  <div className="lyt-input-wrapper">
                    <input
                      className="lyt-input"
                      placeholder="0x..."
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </div>
                </label>

                <label className="lyt-input-label">
                  数量（LYT）
                  <div className="lyt-input-wrapper">
                    <input
                      className="lyt-input"
                      placeholder="10"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>
                </label>
                <button
                  className="lyt-primary-button lyt-full-width"
                  onClick={sendToken}
                  disabled={isSending}
                >
                  {isSending ? "发送中..." : "发送 LYT"}
                </button>
              </>
            )}
          </div>
        </section>

        {/* 右侧：转账记录 */}
        <section className="lyt-right-column">
          <div className="lyt-card">
            <div className="lyt-card-header">
              <h2 className="lyt-card-title">LYT 转账记录</h2>
              <button
                className="lyt-ghost-button"
                onClick={loadTransfers}
                disabled={isTransfersLoading}
              >
                {isTransfersLoading ? "刷新中..." : "刷新"}
              </button>
            </div>

            {/* Tabs */}
            <div className="lyt-tabs">
              <button
                className={
                  activeTab === "all"
                    ? "lyt-tab lyt-tab-active"
                    : "lyt-tab"
                }
                onClick={() => setActiveTab("all")}
              >
                最近转账
              </button>
              <button
                className={
                  activeTab === "mine"
                    ? "lyt-tab lyt-tab-active"
                    : "lyt-tab"
                }
                onClick={() => setActiveTab("mine")}
                disabled={!account}
              >
                我的转账
              </button>
            </div>

            {/* 列表 */}
            <div className="lyt-table-wrapper">
              {shownTransfers.length === 0 ? (
                <div className="lyt-muted">
                  暂无数据，试试在上面发送一笔 LYT。
                </div>
              ) : (
                <table className="lyt-table">
                  <thead>
                    <tr>
                      <th>时间</th>
                      <th>From</th>
                      <th>To</th>
                      <th>数量</th>
                      <th>交易哈希</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownTransfers.map((t) => (
                      <tr key={t.id}>
                        <td>{formatTime(t.timestamp)}</td>
                        <td className="lyt-mono">
                          {t.from.slice(0, 6)}...{t.from.slice(-4)}
                        </td>
                        <td className="lyt-mono">
                          {t.to.slice(0, 6)}...{t.to.slice(-4)}
                        </td>
                        <td>{formatValuePretty(t.value)}</td>
                        <td>
                          <button
                            className="lyt-link-button"
                            onClick={() => openTxOnEtherscan(t.txHash)}
                          >
                            {t.txHash.slice(0, 10)}...
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;