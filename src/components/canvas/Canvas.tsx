import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePreferencesStore } from "@/features/preferences/preferencesStore";
import { useDocumentStore } from "@/features/documents/documentStore";
import {
  connectorsToEdges,
  objectsToNodes,
  type FolioEdge,
  type FolioNode,
} from "@/features/canvas/adapter";
import { canvasActions } from "@/features/canvas/actions";
import { OBJECT_DEFAULT_SIZE } from "@/features/canvas/defaults";
import { setMeasuredSize } from "@/features/canvas/measurements";
import {
  applyNodeChangesToObjects,
  type NodeGraphChange,
} from "@/features/canvas/operations";
import { useCanvasUIStore } from "@/features/canvas/uiStore";
import { useCanvasShortcuts } from "@/features/canvas/useCanvasShortcuts";
import { CanvasToolbar, type AddObjectType } from "./CanvasToolbar";
import { SelectionToolbar } from "./SelectionToolbar";
import { ZoomControls } from "./ZoomControls";
import { ImageDialog } from "./ImageDialog";
import { TextNode } from "./nodes/TextNode";
import { HeadingNode } from "./nodes/HeadingNode";
import { ListNode } from "./nodes/ListNode";
import { TableNode } from "./nodes/TableNode";
import { ImageNode } from "./nodes/ImageNode";
import { ShapeNode } from "./nodes/ShapeNode";
import { GroupNode } from "./nodes/GroupNode";
import "./Canvas.css";

const nodeTypes = {
  text: TextNode,
  heading: HeadingNode,
  list: ListNode,
  table: TableNode,
  image: ImageNode,
  shape: ShapeNode,
  group: GroupNode,
};

function CanvasSurface() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const documentId = useDocumentStore((state) => state.activeDocumentId);
  const document = useDocumentStore(
    (state) => state.documents[state.activeDocumentId],
  );
  const selection = useCanvasUIStore((state) => state.selection);
  const imageDialogTargetId = useCanvasUIStore(
    (state) => state.imageDialogTargetId,
  );
  const showGrid = usePreferencesStore((state) => state.showGrid);
  const { screenToFlowPosition } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const initializedNodes = useRef<Set<string>>(new Set());

  useCanvasShortcuts(documentId);

  const nodes = useMemo(
    () => objectsToNodes(document.objects, selection),
    [document.objects, selection],
  );
  const edges = useMemo(
    () => connectorsToEdges(document.connectors, selection),
    [document.connectors, selection],
  );

  // Some nodes keep their initial hidden state until their internals are
  // refreshed explicitly. Measuring once on mount also lets edges resolve
  // their handles on the first render.
  useEffect(() => {
    const pending = nodes.filter(
      (node) => !initializedNodes.current.has(node.id),
    );
    if (pending.length === 0) return;

    for (const node of pending) {
      initializedNodes.current.add(node.id);
      updateNodeInternals(node.id);
    }
  }, [nodes, updateNodeInternals]);

  const getInsertPosition = useCallback(
    (type: AddObjectType) => {
      const rect = wrapperRef.current?.getBoundingClientRect();
      const size = OBJECT_DEFAULT_SIZE[type];
      const center = rect
        ? screenToFlowPosition({
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          })
        : { x: 0, y: 0 };
      const offset = (document.objects.length % 6) * 22;

      return {
        x: center.x - size.width / 2 + offset,
        y: center.y - 80 + offset,
      };
    },
    [document.objects.length, screenToFlowPosition],
  );

  const handleAdd = useCallback(
    (type: AddObjectType) => {
      canvasActions.addObject(type, getInsertPosition(type));
    },
    [getInsertPosition],
  );

  const handleAddImage = useCallback(() => {
    useCanvasUIStore.getState().openImageDialog();
  }, []);

  const handleNodesChange: OnNodesChange<FolioNode> = useCallback(
    (changes) => {
      const list = changes.toArray();

      for (const change of list) {
        if (change.type === "dimensions" && change.dimensions) {
          setMeasuredSize(change.id, change.dimensions);
        }
      }

      const graphChanges: NodeGraphChange[] = [];

      for (const change of list) {
        if (change.type === "position") {
          graphChanges.push({
            id: change.id,
            type: "position",
            position: change.position,
          });
          continue;
        }

        if (change.type === "dimensions") {
          graphChanges.push({
            id: change.id,
            type: "dimensions",
            dimensions: change.dimensions,
            setAttributes: change.setAttributes,
          });
        }
      }

      if (graphChanges.length === 0) return;

      useDocumentStore.getState().updateObjects(
        documentId,
        (objects) => applyNodeChangesToObjects(objects, graphChanges),
        { history: false },
      );
    },
    [documentId],
  );

  const handleConnect = useCallback((connection: Connection) => {
    canvasActions.connect(
      connection.source,
      connection.target,
      connection.sourceHandle,
      connection.targetHandle,
    );
  }, []);

  const handleSelectionChange = useCallback(
    ({ nodes: selectedNodes, edges: selectedEdges }: {
      nodes: FolioNode[];
      edges: FolioEdge[];
    }) => {
      useCanvasUIStore
        .getState()
        .setSelection([
          ...selectedNodes.map((node) => node.id),
          ...selectedEdges.map((edge) => edge.id),
        ]);
    },
    [],
  );

  return (
    <section
      ref={wrapperRef}
      className="canvas"
      aria-label="Canvas"
      data-grid={showGrid ? "on" : "off"}
    >
      <ReactFlow<FolioNode, FolioEdge>
        className="canvas__flow"
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultViewport={document.viewport}
        minZoom={0.2}
        maxZoom={2.5}
        nodesDraggable
        nodesConnectable
        elementsSelectable
        selectionOnDrag
        selectionMode={SelectionMode.Partial}
        panOnDrag={[1, 2]}
        panActivationKeyCode="Space"
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        defaultEdgeOptions={{ type: "smoothstep" }}
        connectionLineStyle={{
          stroke: "var(--text-tertiary)",
          strokeWidth: 1.4,
        }}
        onNodesChange={handleNodesChange}
        onConnect={handleConnect}
        onSelectionChange={handleSelectionChange}
        onNodeDragStart={() => {
          useDocumentStore.getState().beginHistory(documentId);
        }}
        onNodeDragStop={() => {
          useDocumentStore.getState().commitHistory(documentId);
        }}
        onSelectionDragStart={() => {
          useDocumentStore.getState().beginHistory(documentId);
        }}
        onSelectionDragStop={() => {
          useDocumentStore.getState().commitHistory(documentId);
        }}
        onNodeClick={(_, node) => {
          const editingId = useCanvasUIStore.getState().editingId;
          if (editingId && editingId !== node.id) {
            canvasActions.finishEditing();
          }
        }}
        onPaneClick={() => {
          canvasActions.finishEditing();
          useCanvasUIStore.getState().clearSelection();
        }}
        onMoveEnd={(_, viewport) => {
          useDocumentStore.getState().setViewport(documentId, viewport);
        }}
      >
        {showGrid ? (
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1}
            color="var(--grid-dot)"
          />
        ) : null}
      </ReactFlow>

      {document.objects.length === 0 ? (
        <div className="canvas__empty" aria-hidden="true">
          <p className="canvas__empty-title">A blank canvas</p>
          <p className="canvas__empty-hint">
            Add text, tables, shapes, or images. Double-click anything to edit.
          </p>
        </div>
      ) : null}

      <CanvasToolbar onAdd={handleAdd} onAddImage={handleAddImage} />
      <SelectionToolbar />
      <ZoomControls />

      {imageDialogTargetId !== null ? (
        <ImageDialog position={getInsertPosition("image")} />
      ) : null}
    </section>
  );
}

export function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasSurface />
    </ReactFlowProvider>
  );
}
