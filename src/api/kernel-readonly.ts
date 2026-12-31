// 薄适配：只读内核传输实现归位共享 kit `core/lv-kernel-readonly.ts`（T-W2-17，打卡投射在 render/core/）。
import {
    createKernelReadonlyTransport as createSharedKernelReadonlyTransport,
    type KernelReadonlyApiLike,
    type KernelReadonlyFetchResponseLike,
    type KernelReadonlyNotebook,
    type KernelReadonlyStorageObjectLike,
    type KernelReadonlyStorageState,
    type KernelReadonlyTransport as SharedKernelReadonlyTransport,
} from "../render/core/lv-kernel-readonly";

export type {
    KernelReadonlyApiLike,
    KernelReadonlyNotebook,
    KernelReadonlyStorageObjectLike,
    KernelReadonlyStorageState,
};

/** 兼容旧名：传输只依赖 ok / status / text。 */
export type KernelReadonlyResponseLike = KernelReadonlyFetchResponseLike;

export type KernelReadonlyTransport = Pick<
    SharedKernelReadonlyTransport,
    "readStorage" | "storageJson" | "sqlRows" | "notebookAccess"
>;

export function createKernelReadonlyTransport(api: KernelReadonlyApiLike): KernelReadonlyTransport {
    const transport = createSharedKernelReadonlyTransport(api);
    return {
        readStorage: transport.readStorage,
        storageJson: transport.storageJson,
        sqlRows: transport.sqlRows,
        notebookAccess: transport.notebookAccess,
    };
}
