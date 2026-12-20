import modelData from '../../data/models.json'
import clientData from '../../data/clients.json'
import snapshot from '../../data/benchmarks.latest.json'
import type { Client, Model, Snapshot } from './types'
export { default as errors } from '../../data/errors.json'
export const models = modelData as Model[]
export const clients = clientData as Client[]
export const benchmarks = snapshot as Snapshot
export function isCompatible(client: Client, model: Model): boolean {
  if (!model.protocols.includes(client.primaryProtocol)) return false
  if (client.excludedVendors?.includes(model.vendor)) return false
  return true
}
export function defaultSetupPair() {
  const client = clients.find((c) => c.slug === 'cline') ?? clients[0]
  const model = models.find((m) => isCompatible(client, m)) ?? models[0]
  return { client, model }
}
export function getCompatibleSetupPairs() {
  return clients.flatMap((client) =>
    models
      .filter((m) => isCompatible(client, m))
      .map((model) => ({ client, model, path: `/setup/${client.slug}/${model.slug}/` })),
  )
}
export const availabilityLabel = {
  pending_gateway_verification: '网关待验证',
  listed: '网关已列出，待实调',
  live_verified: '网关实调通过',
}
