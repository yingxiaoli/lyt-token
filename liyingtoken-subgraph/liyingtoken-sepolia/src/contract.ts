import { BigInt } from "@graphprotocol/graph-ts";
import { Transfer as TransferEvent } from "../generated/Contract/Contract";
import { Transfer } from "../generated/schema";

export function handleTransfer(event: TransferEvent): void {
  // id = txHash-logIndex，保证唯一
  let id = event.transaction.hash.toHex() + "-" + event.logIndex.toString();

  let entity = new Transfer(id);

  entity.from = event.params.from;
  entity.to = event.params.to;
  entity.value = event.params.value;

  entity.txHash = event.transaction.hash;
  entity.blockNumber = event.block.number;
  entity.timestamp = event.block.timestamp;

  entity.save();
}