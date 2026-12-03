import { http, createConfig } from 'wagmi'
import { bsc } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'
import { RPC_URL } from './config'

// Injected connector ONLY: Binance Wallet dApp browser, Binance Wallet extension, MetaMask.
// No walletConnect() -> no QR code anywhere (hackathon rule).
export const config = createConfig({
  chains: [bsc],
  connectors: [injected({ shimDisconnect: true })],
  transports: { [bsc.id]: http(RPC_URL) },
  ssr: true,
})

declare module 'wagmi' {
  interface Register {
    config: typeof config
  }
}
