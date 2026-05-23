import { BadRequestException, Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './entities/product.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationDTO } from 'src/common/dtos/pagination.dto';
import { validate as isUUID } from 'uuid';

@Injectable()
export class ProductsService {
  
  private readonly logger = new Logger('ProductsService')

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>
  ){}
  
  async create(createProductDto: CreateProductDto) {

    try {
      const product = this.productRepository.create(createProductDto);
      await this.productRepository.save( product );

      return product;

    } catch (error:any) {
      console.log(error);

      this.handleDBExceptions(error);
    }

  }

  findAll(paginationDto: PaginationDTO) {
    const { limit = 10, offset = 0 } = paginationDto;

    return this.productRepository.find({
      take: limit, 
      skip: offset,
      // relationships
    })
  }

  async findOne(term: string) {

    let product: Product | null | undefined;

    if( isUUID(term) ){
    
      product = await this.productRepository.findOneBy({ id: term });
    
    } else {
      const queryBuilder = this.productRepository.createQueryBuilder();
      
      product = await queryBuilder.where('LOWER(title) =:title or slug =:slug', {
        title: term.toLowerCase(),
        slug: term.toLowerCase()
      }).getOne();
    }

    if(!product)
      throw new NotFoundException('Product not found')

    return product;
  }

  async update(id: string, updateProductDto: UpdateProductDto) {

    const product = await this.productRepository.preload({
     id: id ,
     ...updateProductDto 
    })

    if( !product ) throw new NotFoundException(`Product with ID: ${id} not found`);

    try {

      await this.productRepository.save( product );

      return product;
    } catch (error) {
      console.log(error);

      this.handleDBExceptions(error);
    }


    return product;
  }

  async remove(id: string) {
    const product = await this.productRepository.findOneBy({ id });

    if( !product )
      throw new NotFoundException(`Product with ID: ${id} does not exists`)

    await this.productRepository.remove( product )

    return product
  }

  private handleDBExceptions( error:any ){
    if( error.code === '23505' ){
      throw new BadRequestException(error.detail)
    }
    
    this.logger.error(error)
    throw new InternalServerErrorException('Unexpected error, check server logs')
  }
}
