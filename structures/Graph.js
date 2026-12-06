class Graph{
 constructor(){this.adj=new Map();}
 addVertex(v){if(!this.adj.has(v))this.adj.set(v,new Map());}
 addEdge(a,b,w,{bidirectional=true}={}){if(!Number.isFinite(w)||w<0)throw new Error('Bobot harus angka nonnegatif');this.addVertex(a);this.addVertex(b);this.adj.get(a).set(b,w);if(bidirectional)this.adj.get(b).set(a,w);}
 removeEdge(a,b){this.adj.get(a)?.delete(b);this.adj.get(b)?.delete(a);}
 removeVertex(v){if(!this.adj.has(v))return false;this.adj.delete(v);for(const edges of this.adj.values())edges.delete(v);return true;}
 getNeighbors(v){return [...(this.adj.get(v)||new Map())].map(([node,weight])=>({node,weight}));}
 displayGraph(){return [...this.adj].map(([vertex,edges])=>({vertex,neighbors:this.getNeighbors(vertex)}));}
 dijkstra(start,end){if(!this.adj.has(start)||!this.adj.has(end))return null;const dist=new Map([...this.adj.keys()].map(v=>[v,Infinity])),prev=new Map(),unvisited=new Set(this.adj.keys());dist.set(start,0);while(unvisited.size){let u=null;for(const v of unvisited)if(u===null||dist.get(v)<dist.get(u))u=v;if(u===null||dist.get(u)===Infinity)break;unvisited.delete(u);if(u===end)break;for(const [v,w] of this.adj.get(u)){const d=dist.get(u)+w;if(d<dist.get(v)){dist.set(v,d);prev.set(v,u);}}}if(!Number.isFinite(dist.get(end)))return null;const path=[];for(let v=end;v!==undefined;v=prev.get(v)){path.unshift(v);if(v===start)break;}return{path,distance:dist.get(end)};}
}
module.exports=Graph;
