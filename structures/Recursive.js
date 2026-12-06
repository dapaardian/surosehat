function traverse(node,visit=()=>{},depth=0,maxDepth=100){if(!node)return 0;if(depth>maxDepth)throw new Error('Kedalaman hierarki melewati batas');visit(node,depth);let count=node.type==='puskesmas'?1:0;for(const child of node.children||[])count+=traverse(child,visit,depth+1,maxDepth);return count;}
function facilitiesInBranch(node){return traverse(node, n=>{},0);}
function findByDistrict(node,district){if(!node)return[];if(node.type==='kecamatan'&&node.name===district)return collect(node);return(node.children||[]).flatMap(c=>findByDistrict(c,district));}
function collect(node){if(!node)return[];return[...(node.type==='puskesmas'?[node]:[]),...(node.children||[]).flatMap(collect)];}
module.exports={traverse,facilitiesInBranch,findByDistrict};
