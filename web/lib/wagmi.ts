import { http, createConfig } from 'wagmi'
import { bsc } from 'wagmi/chains'
import { injected } from '@wagmi/core'
import { RPC_URL } from './config'

// Injected connector ONLY: Binance Wallet dApp browser, Binance Wallet extension, MetaMask.
// No walletConnect() -> no QR code anywhere (hackathon rule).
// Imported from @wagmi/core (not wagmi/connectors) so the Coinbase SDK and its optional deps stay out of the bundle.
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
