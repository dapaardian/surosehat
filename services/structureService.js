const Stack=require('../structures/Stack');
const Queue=require('../structures/Queue');
const {LinkedList}=require('../structures/LinkedList');
const {Tree,TreeNode}=require('../structures/Tree');
const Graph=require('../structures/Graph');
const recursive=require('../structures/Recursive');

const stack=new Stack(100);
const queue=new Queue();

function createTree(facilities){
  const tree=new Tree();
  for(const facility of facilities){
    const regionId=`wilayah-${facility.kecamatan}`;
    if(!tree.searchNode(regionId))tree.insertNode('surabaya',new TreeNode(regionId,facility.kecamatan,'kecamatan'));
    tree.insertNode(regionId,new TreeNode(`p-${facility.id}`,facility.nama,'puskesmas',facility));
  }
  return tree;
}

function createDirectory(rows){
  const linked=new LinkedList();
  rows.forEach(facility=>linked.insert(facility));
  const facilities=linked.traverse();
  const tree=createTree(facilities);
  const districts=tree.root.children.map(node=>({
    nama:node.name,
    jumlah:recursive.facilitiesInBranch(node),
    puskesmas:recursive.findByDistrict(tree.root,node.name).map(item=>item.data)
  }));
  return{facilities,districts,total:recursive.facilitiesInBranch(tree.root)};
}

module.exports={stack,queue,LinkedList,Tree,TreeNode,Graph,recursive,createTree,createDirectory};
